"use client";

import React, { useState, useCallback, useEffect, useRef } from "react";

const LETTER_COLORS: Record<string, string> = {
  A: "#efe3ae", E: "#efe3ae",
  I: "#bae3ba", İ: "#efe3ae", Y: "#c7d8f9",
  O: "#bae3ba", U: "#bae3ba",
  Ö: "#f7c2aa", Ü: "#c7d8f9",
  B: "#c7d8f9", C: "#c7d8f9", Ç: "#c7d8f9", D: "#c7d8f9", F: "#f7c2aa",
  G: "#f7c2aa", Ğ: "#f7c2aa", H: "#f7c2aa", J: "#f7c2aa", K: "#efe3ae",
  L: "#efe3ae", M: "#bae3ba", N: "#efe3ae", P: "#f7c2aa", R: "#efe3ae",
  S: "#bae3ba", Ş: "#c7d8f9", T: "#efe3ae", V: "#f7c2aa", Z: "#c7d8f9",
};

const POINTS_MAP: Record<string, number> = {
  A: 1, B: 3, C: 4, Ç: 4, D: 3, E: 1, F: 7, G: 5, Ğ: 8, H: 5,
  I: 2, İ: 1, J: 10, K: 1, L: 1, M: 2, N: 1, O: 2, Ö: 7, P: 5,
  R: 1, S: 2, Ş: 4, T: 1, U: 2, Ü: 3, V: 7, Y: 3, Z: 4,
};

type CellType = "" | "tw" | "dw" | "tl" | "dl" | "star";
type Player = "human" | "ai";
const ROW_LABELS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O"];

function getCellType(r: number, c: number): CellType {
  if (r === 7 && c === 7) return "star";
  const tw = [[0, 0], [0, 7], [0, 14], [7, 0], [7, 14], [14, 0], [14, 7], [14, 14]];
  if (tw.some(([a, b]) => a === r && b === c)) return "tw";
  const dw = [[1, 1], [2, 2], [3, 3], [4, 4], [1, 13], [2, 12], [3, 11], [4, 10],
  [10, 4], [11, 3], [12, 2], [13, 1], [10, 10], [11, 11], [12, 12], [13, 13]];
  if (dw.some(([a, b]) => a === r && b === c)) return "dw";
  const tl = [[1, 5], [1, 9], [5, 1], [5, 5], [5, 9], [5, 13],
  [9, 1], [9, 5], [9, 9], [9, 13], [13, 5], [13, 9]];
  if (tl.some(([a, b]) => a === r && b === c)) return "tl";
  const dl = [[0, 3], [0, 11], [2, 6], [2, 8], [3, 0], [3, 7], [3, 14],
  [6, 2], [6, 6], [6, 8], [6, 12], [7, 3], [7, 11],
  [8, 2], [8, 6], [8, 8], [8, 12], [11, 0], [11, 7], [11, 14],
  [12, 6], [12, 8], [14, 3], [14, 11]];
  if (dl.some(([a, b]) => a === r && b === c)) return "dl";
  return "";
}

function cellStyle(type: CellType) {
  switch (type) {
    case "tw": return { bg: "#f0b0a0", labelColor: "#b84030", labelSize: "text-[15px]" };
    case "dw": return { bg: "#f5d0b0", labelColor: "#b88030", labelSize: "text-[15px]" };
    case "tl": return { bg: "#7aaac8", labelColor: "rgba(255,255,255,0.7)", labelSize: "text-[15px]" };
    case "dl": return { bg: "#b8d8ec", labelColor: "transparent", labelSize: "text-[15px]" };
    case "star": return { bg: "#d0b8d8", labelColor: "rgba(255,255,255,0.6)", labelSize: "text-[23px]" };
    default: return { bg: "#f0ece4", labelColor: "transparent", labelSize: "text-[15px]" };
  }
}

function getCellLabel(type: CellType): string {
  if (type === "tw") return "×3";
  if (type === "dw") return "×2";
  if (type === "star") return "★";
  return "";
}

interface PlacedTile {
  letter: string;
  points: number;
  isBlank: boolean;
  placedBy: Player;
}

interface MoveEntry {
  turn: number;
  player: Player;
  tiles: { letter: string; row: number; col: number; points: number }[];
  totalPoints: number;
}

export default function ScrabbleSolver() {
  const [board, setBoard] = useState<(PlacedTile | null)[][]>(
    Array.from({ length: 15 }, () => Array(15).fill(null))
  );
  const [rackLetters, setRackLetters] = useState<string[]>([]);
  const [currentTurn, setCurrentTurn] = useState<Player>("human");
  const [turnNumber, setTurnNumber] = useState(1);
  const [moves, setMoves] = useState<MoveEntry[]>([]);
  const [humanScore, setHumanScore] = useState(0);
  const [aiScore, setAiScore] = useState(0);
  const [alert, setAlert] = useState<{ message: string; type: "error" | "success" } | null>(null);
  const [verifying, setVerifying] = useState(false);
  const alertTimeout = useRef<NodeJS.Timeout | null>(null);

  const [pendingTiles, setPendingTiles] = useState<{ row: number; col: number; letter: string; points: number }[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [blankPrompt, setBlankPrompt] = useState<{
    current: { row: number, col: number, letter: string };
    remaining: { row: number, col: number, letter: string }[];
    allProcessed: { row: number, col: number, letter: string, isBlank: boolean }[];
  } | null>(null);

  const backendWS = useRef<WebSocket | null>(null);
  const robotResponseResolve = useRef<((value: string) => void) | null>(null);
  const boardRef = useRef(board);

  useEffect(() => {
    boardRef.current = board;
  }, [board]);

  const showAlert = useCallback((message: string, type: "error" | "success" = "error") => {
    if (alertTimeout.current) clearTimeout(alertTimeout.current);
    setAlert({ message, type });
    alertTimeout.current = setTimeout(() => setAlert(null), 5000);
  }, []);

  const verifyBoard = useCallback(async (boardState: (PlacedTile | null)[][]) => {
    const hasTiles = boardState.some(row => row.some(cell => cell !== null));
    if (!hasTiles) return;

    setVerifying(true);
    try {
      const boardJson = getBoardJson();
      console.log(boardJson);

      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(boardJson),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.invalidWords && data.invalidWords.length > 0) {
          showAlert(`Invalid words: ${data.invalidWords.join(", ")}`, "error");
        }
      }
    } catch {
      // silently ignore verify errors
    } finally {
      setVerifying(false);
    }
  }, [showAlert]);

  const placeTile = useCallback((row: number, col: number, letter: string, isBlank = false, player?: Player) => {
    const upper = letter.toUpperCase();
    const pts = isBlank ? 0 : (POINTS_MAP[upper] ?? 0);
    const who = player ?? currentTurn;
    setBoard((prev) => {
      const next = prev.map((r) => [...r]);
      next[row][col] = { letter: upper, points: pts, isBlank, placedBy: who };
      return next;
    });
    setPendingTiles(prev => [...prev.filter(t => !(t.row === row && t.col === col)), { row, col, letter: upper, points: pts }]);
  }, [currentTurn]);

  const removeTile = useCallback((row: number, col: number) => {
    setBoard((prev) => {
      const next = prev.map((r) => [...r]);
      next[row][col] = null;
      return next;
    });
    setPendingTiles(prev => prev.filter(t => !(t.row === row && t.col === col)));
  }, []);

  const finishScanPlacement = useCallback((newTiles: { row: number, col: number, letter: string, isBlank: boolean }[]) => {
    const currentBoard = boardRef.current;
    const nextBoard = currentBoard.map(r => [...r]);
    const tilesToProcess = newTiles.map(t => {
      const upper = t.letter.toUpperCase();
      const pts = t.isBlank ? 0 : (POINTS_MAP[upper] ?? 0);
      nextBoard[t.row][t.col] = { letter: upper, points: pts, isBlank: t.isBlank, placedBy: "human" };
      return { row: t.row, col: t.col, letter: upper, points: pts };
    });

    setBoard(nextBoard);

    setPendingTiles(prev => {
      const updated = [...prev];
      for (const tp of tilesToProcess) {
        if (!updated.some(p => p.row === tp.row && p.col === tp.col)) {
          updated.push(tp);
        }
      }
      return updated;
    });

    showAlert(`Scanned ${tilesToProcess.length} tiles. Please verify and click End Turn.`, "success");
  }, [showAlert]);

  const handleScanResults = useCallback((data: { board: Record<string, string>, rack: (string | null)[] }) => {
    setIsScanning(false);
    const currentBoard = boardRef.current;

    // Process rack
    const newRack = data.rack.map(l => l === "EMPTY" ? " " : l === null ? "" : l).filter(l => l !== "");
    setRackLetters(newRack);

    // Process board
    const newTilesFromScan: { row: number, col: number, letter: string }[] = [];

    for (const [cell, letter] of Object.entries(data.board)) {
      const rStr = cell.charAt(0);
      const cStr = cell.slice(1);
      const row = ROW_LABELS.indexOf(rStr);
      const col = parseInt(cStr) - 1;

      if (currentBoard[row][col] === null) {
        newTilesFromScan.push({ row, col, letter });
      }
    }

    if (newTilesFromScan.length === 0) {
      showAlert("No new tiles detected on the board!", "error");
      return;
    }

    const blanks = newTilesFromScan.filter(t => t.letter === "EMPTY");
    const nonBlanks = newTilesFromScan.filter(t => t.letter !== "EMPTY").map(t => ({ ...t, isBlank: false }));

    if (blanks.length > 0) {
      setBlankPrompt({
        current: blanks[0],
        remaining: blanks.slice(1),
        allProcessed: nonBlanks
      });
    } else {
      finishScanPlacement(nonBlanks);
    }
  }, [showAlert, finishScanPlacement]);

  const handleScanResultsRef = useRef(handleScanResults);
  useEffect(() => {
    handleScanResultsRef.current = handleScanResults;
  }, [handleScanResults]);

  useEffect(() => {
    const connectWs = () => {
      const backendSocket = new WebSocket("ws://localhost:8765");

      backendSocket.onopen = () => {
        console.log("Connected to backend WS");
      };

      backendSocket.onmessage = (event) => {
        const data = JSON.parse(event.data);

        // Robot command response
        if (data.type === "robot" && robotResponseResolve.current) {
          robotResponseResolve.current(data.response);
          robotResponseResolve.current = null;
          return;
        }

        // Scan results or error
        if (data.error) {
          showAlert(data.error, "error");
          setIsScanning(false);
          return;
        }
        handleScanResultsRef.current(data);
      };

      backendSocket.onclose = () => {
        setTimeout(connectWs, 3000);
      };

      backendWS.current = backendSocket;
    };
    connectWs();
    return () => {
      backendWS.current?.close();
    };
  }, [showAlert]);

  const sendRobotCommand = useCallback((command: string): Promise<string> => {
    return new Promise((resolve, reject) => {
      if (!backendWS.current || backendWS.current.readyState !== WebSocket.OPEN) {
        resolve("ERROR:NOT_CONNECTED");
        return;
      }
      robotResponseResolve.current = resolve;
      backendWS.current.send(command);
      // Timeout after 35 seconds
      setTimeout(() => {
        if (robotResponseResolve.current === resolve) {
          robotResponseResolve.current = null;
          resolve("ERROR:TIMEOUT");
        }
      }, 35000);
    });
  }, []);

  const handleBlankSubmit = (letter: string) => {
    const upper = letter.toUpperCase();
    if (!POINTS_MAP.hasOwnProperty(upper)) {
      showAlert("Invalid letter for Turkish Scrabble!", "error");
      return;
    }

    if (!blankPrompt) return;

    const newProcessed = [
      ...blankPrompt.allProcessed,
      { ...blankPrompt.current, letter: upper, isBlank: true }
    ];

    if (blankPrompt.remaining.length > 0) {
      setBlankPrompt({
        current: blankPrompt.remaining[0],
        remaining: blankPrompt.remaining.slice(1),
        allProcessed: newProcessed
      });
    } else {
      setBlankPrompt(null);
      finishScanPlacement(newProcessed);
    }
  };

  const setRack = useCallback((letters: string[]) => {
    setRackLetters(letters.map((l) => l.toUpperCase()).slice(0, 7));
  }, []);

  const calculateTurnPoints = (
    tiles: { row: number, col: number, letter: string, points: number }[],
    currentBoard: (PlacedTile | null)[][]
  ) => {
    if (tiles.length === 0) return 0;

    const wordsFormed = new Map<string, { r: number, c: number }[]>();

    const addWord = (tilesCoords: { r: number, c: number }[]) => {
      if (tilesCoords.length === 0) return;
      const key = `${tilesCoords[0].r},${tilesCoords[0].c}-${tilesCoords[tilesCoords.length - 1].r},${tilesCoords[tilesCoords.length - 1].c}`;
      if (!wordsFormed.has(key)) {
        wordsFormed.set(key, tilesCoords);
      }
    };

    for (const pt of tiles) {
      let cStart = pt.col;
      while (cStart > 0 && currentBoard[pt.row][cStart - 1] !== null) cStart--;
      let cEnd = pt.col;
      while (cEnd < 14 && currentBoard[pt.row][cEnd + 1] !== null) cEnd++;
      if (cEnd > cStart) {
        const coords = [];
        for (let c = cStart; c <= cEnd; c++) coords.push({ r: pt.row, c });
        addWord(coords);
      }

      let rStart = pt.row;
      while (rStart > 0 && currentBoard[rStart - 1][pt.col] !== null) rStart--;
      let rEnd = pt.row;
      while (rEnd < 14 && currentBoard[rEnd + 1][pt.col] !== null) rEnd++;
      if (rEnd > rStart) {
        const coords = [];
        for (let r = rStart; r <= rEnd; r++) coords.push({ r, c: pt.col });
        addWord(coords);
      }
    }

    if (wordsFormed.size === 0 && tiles.length === 1) {
      addWord([{ r: tiles[0].row, c: tiles[0].col }]);
    }

    let totalTurnScore = 0;

    for (const coords of wordsFormed.values()) {
      let wordScore = 0;
      let wordMultiplier = 1;

      for (const { r, c } of coords) {
        const tile = currentBoard[r][c]!;
        const isNew = tiles.some(pt => pt.row === r && pt.col === c);

        let letterMultiplier = 1;
        if (isNew) {
          const cellType = getCellType(r, c);
          if (cellType === "dl") letterMultiplier = 2;
          if (cellType === "tl") letterMultiplier = 3;
          if (cellType === "dw" || cellType === "star") wordMultiplier *= 2;
          if (cellType === "tw") wordMultiplier *= 3;
        }
        wordScore += tile.points * letterMultiplier;
      }

      totalTurnScore += wordScore * wordMultiplier;
    }

    if (tiles.length === 7) {
      totalTurnScore += 50;
    }

    return totalTurnScore;
  }

  const endTurn = useCallback((manualTiles?: typeof pendingTiles, manualPoints?: number) => {
    const tilesToProcess = manualTiles ?? pendingTiles;
    if (tilesToProcess.length === 0) {
      showAlert("No tiles placed this turn!", "error");
      return;
    }

    const turnPoints = manualPoints ?? calculateTurnPoints(tilesToProcess, board);
    const move: MoveEntry = {
      turn: turnNumber,
      player: currentTurn,
      tiles: [...tilesToProcess],
      totalPoints: turnPoints,
    };

    setMoves(prev => [...prev, move]);

    if (currentTurn === "human") {
      setHumanScore(prev => prev + turnPoints);
    } else {
      setAiScore(prev => prev + turnPoints);
    }

    setPendingTiles([]);
    setCurrentTurn(prev => prev === "human" ? "ai" : "human");
    setTurnNumber(prev => prev + 1);
    showAlert(`${currentTurn === "human" ? "Human" : "AI"} scored ${turnPoints} points!`, "success");
  }, [pendingTiles, board, currentTurn, turnNumber, showAlert]);

  const handleEndTurnClick = () => {
    endTurn();
  };

  const handleScanBoardClick = () => {
    if (backendWS.current && backendWS.current.readyState === WebSocket.OPEN) {
      setBoard(prev => {
        const next = prev.map(r => [...r]);
        pendingTiles.forEach(pt => {
          next[pt.row][pt.col] = null;
        });
        return next;
      });
      setPendingTiles([]);
      setIsScanning(true);
      backendWS.current.send("scan_board");
    } else {
      showAlert("WebSocket not connected!", "error");
    }
  };

  const skipTurn = useCallback(() => {
    const move: MoveEntry = {
      turn: turnNumber,
      player: currentTurn,
      tiles: [],
      totalPoints: 0,
    };

    setMoves(prev => [...prev, move]);
    setPendingTiles([]);
    setCurrentTurn(prev => prev === "human" ? "ai" : "human");
    setTurnNumber(prev => prev + 1);
    showAlert(`${currentTurn === "human" ? "Human" : "AI"} skipped their turn.`, "error");
  }, [currentTurn, turnNumber, showAlert]);

  const getBoardJson = useCallback(() => {
    const boardJson = board.map((row, y) =>
      row.map((tile, x) => ({
        isEmpty: tile === null,
        tile: tile
          ? { character: tile.letter.toLocaleLowerCase('tr-TR'), isBlank: tile.isBlank, placedBy: tile.placedBy }
          : null,
        x, y,
      }))
    );
    return {
      board: boardJson,
      characters: rackLetters.map((l) => l.toLocaleLowerCase('tr-TR')),
      game: "scrabble",
      locale: "tr-TR",
    };
  }, [board, rackLetters]);

  const loadBoardJson = useCallback((json: { board: any[][]; characters?: string[];[key: string]: any }) => {
    const newBoard: (PlacedTile | null)[][] = Array.from({ length: 15 }, () => Array(15).fill(null));
    for (const row of json.board) {
      for (const cell of row) {
        if (!cell.isEmpty && cell.tile) {
          const letter = cell.tile.character.toUpperCase();
          const isBlank = cell.tile.isBlank ?? false;
          const placedBy: Player = cell.tile.placedBy ?? "human";
          newBoard[cell.y][cell.x] = {
            letter,
            points: isBlank ? 0 : (POINTS_MAP[letter] ?? 0),
            isBlank,
            placedBy,
          };
        }
      }
    }
    setBoard(newBoard);
    if (json.characters) {
      setRackLetters(json.characters.map((c: string) => c.toUpperCase()).slice(0, 7));
    }
  }, []);

  useEffect(() => {
    verifyBoard(board);
  }, [board, verifyBoard]);

  useEffect(() => {
    const solve = async () => {
      const boardJson = getBoardJson();
      const res: any[] = await fetch("/api/solve", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          board: boardJson.board,
          characters: boardJson.characters,
          game: boardJson.game,
          locale: boardJson.locale,
        }),
      }).then((res) => res.json());

      if (res.length > 0) {
        const bestMove = res.sort((a, b) => b.points - a.points)[0];
        let availableRackLetters = [...rackLetters];
        const aiPlacedTiles: typeof pendingTiles = [];

        for (const cell of bestMove.cells) {
          if (cell.isEmpty) {
            const letter = cell.tile?.character.toLocaleUpperCase('tr-TR') ?? "";
            const isBlank = cell.tile?.isBlank ?? false;
            const points = isBlank ? 0 : (POINTS_MAP[letter] ?? 0);

            console.log(`Placing ${letter} at ${cell.x},${cell.y}`);
            placeTile(cell.y, cell.x, letter, isBlank, 'ai');
            aiPlacedTiles.push({ row: cell.y, col: cell.x, letter, points });

            const letterToFind = isBlank ? " " : letter;
            const index = availableRackLetters.indexOf(letterToFind);
            if (index !== -1) {
              availableRackLetters[index] = "";
              await sendRobotCommand(`RACK,${index + 1}`);
            } else {
              const fallbackIndex = availableRackLetters.indexOf(letter);
              if (fallbackIndex !== -1) {
                availableRackLetters[fallbackIndex] = "";
                await sendRobotCommand(`RACK,${fallbackIndex + 1}`);
              }
            }
            await sendRobotCommand(`BOARD,${cell.x + 1}, ${cell.y + 1}`);
          }
        }

        await sendRobotCommand("HOME");
        setRackLetters(availableRackLetters);
        endTurn(aiPlacedTiles, bestMove.points);
      } else {
        skipTurn();
      }
    }
    if (currentTurn === "ai") {
      solve();
    }
  }, [currentTurn, skipTurn, sendRobotCommand]);

  if (typeof window !== "undefined") {
    const w = window as any;
    w.placeTile = placeTile;
    w.removeTile = removeTile;
    w.setRack = setRack;
    w.getBoardJson = getBoardJson;
    w.loadBoardJson = loadBoardJson;
    w.endTurn = endTurn;
    w.skipTurn = skipTurn;
    w.sendRobotCommand = sendRobotCommand;
  }

  const humanTiles: { letter: string; pos: string; pts: number }[] = [];
  const aiTiles: { letter: string; pos: string; pts: number }[] = [];
  board.forEach((row, r) => {
    row.forEach((tile, c) => {
      if (!tile) return;
      const entry = { letter: tile.letter, pos: `${ROW_LABELS[r]}${c + 1}`, pts: tile.points };
      if (tile.placedBy === "human") humanTiles.push(entry);
      else aiTiles.push(entry);
    });
  });

  return (
    <main className="flex items-start justify-center min-h-screen p-4 gap-6">
      {blankPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white p-6 rounded-xl shadow-2xl w-80 text-center transform transition-all scale-100">
            <h2 className="text-xl font-bold mb-2 text-gray-800">Blank Tile Found!</h2>
            <p className="mb-6 text-sm text-gray-500 font-medium">
              What letter does the blank tile at <span className="font-extrabold text-blue-600">{ROW_LABELS[blankPrompt.current.row]}{blankPrompt.current.col + 1}</span> represent?
            </p>
            <input
              autoFocus
              type="text"
              maxLength={1}
              className="w-20 h-20 text-center text-4xl font-extrabold border-[3px] border-gray-200 rounded-xl uppercase focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none mb-4 transition-all shadow-inner text-gray-800"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const val = e.currentTarget.value.toUpperCase();
                  if (val.trim()) {
                    handleBlankSubmit(val);
                  }
                }
              }}
            />
            <p className="text-xs text-gray-400 font-medium mt-2">Type a letter and press Enter</p>
          </div>
        </div>
      )}

      <div className="flex flex-col items-center gap-5 flex-shrink-0">
        {alert && (
          <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50">
            <div className={`px-5 py-2.5 rounded-full shadow-sm border flex items-center gap-3 text-sm font-medium transition-all ${alert.type === "error" ? "bg-red-50 text-red-800 border-red-200" : "bg-emerald-50 text-emerald-800 border-emerald-200"
              }`}>
              <span>{alert.message}</span>
              <button
                className="opacity-50 hover:opacity-100 transition-opacity text-lg leading-none ml-1 pb-0.5"
                onClick={() => setAlert(null)}
              >
                ×
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-center mt-8">
          <div
            id="scrabble-board"
            className="grid gap-[2px] rounded-lg p-[2px]"
            style={{
              gridTemplateColumns: "30px repeat(15, 1fr)",
              gridTemplateRows: "30px repeat(15, 1fr)",
              background: "#f4f4f4",
              border: "3px solid #e0e0e0",
              width: "min(100vh, 100vw, 750px)",
              height: "min(100vh, 100vw, 750px)",
              boxShadow: "10px 10px 10px rgba(0,0,0,0.12)",
            }}
          >
            <div />
            {Array.from({ length: 15 }, (_, i) => (
              <div key={`c${i}`} className="flex items-center justify-center text-xs font-bold select-none" style={{ color: "#9a9080" }}>
                {i + 1}
              </div>
            ))}

            {Array.from({ length: 15 }, (_, r) => (
              <React.Fragment key={`r${r}`}>
                <div className="flex items-center justify-center text-xs font-bold select-none" style={{ color: "#9a9080" }}>
                  {ROW_LABELS[r]}
                </div>
                {Array.from({ length: 15 }, (_, c) => {
                  const type = getCellType(r, c);
                  const tile = board[r][c];
                  const s = cellStyle(type);

                  const playerBorder = tile
                    ? tile.placedBy === "human"
                      ? "2px solid rgba(59,130,246,0.6)"
                      : "2px solid rgba(239,68,68,0.6)"
                    : undefined;

                  return (
                    <div
                      key={`${r}-${c}`}
                      className="relative flex items-center justify-center rounded-[3px] overflow-hidden transition-all duration-150"
                      style={{ background: s.bg }}
                      title={`${ROW_LABELS[r]}${c + 1}${tile ? ` (${tile.placedBy})` : ""}`}
                    >
                      {tile ? (
                        <div
                          className="absolute inset-[1px] flex items-center justify-center rounded-[3px] text-2xl font-extrabold z-[1]"
                          style={{
                            background: tile.isBlank ? "rgb(255, 255, 255)" : (LETTER_COLORS[tile.letter] || "#999"),
                            color: "rgb(0, 0, 0)",
                            textShadow: "0 1px 2px rgba(0,0,0,0.18)",
                            // boxShadow: "inset 0 -2px 0 rgba(0,0,0,0.12), 0 1px 3px rgba(0,0,0,0.10)",
                            border: playerBorder,
                          }}
                        >
                          {tile.letter}
                          <span className="absolute bottom-[1px] right-[3px] text-[12px] font-bold">
                            {tile.points}
                          </span>
                          <span
                            className="absolute top-[1px] left-[2px] w-[5px] h-[5px] rounded-full"
                            style={{ background: tile.placedBy === "human" ? "#3b82f6" : "#ef4444" }}
                          />
                        </div>
                      ) : (
                        <span
                          className={`${s.labelSize} font-extrabold text-center leading-tight pointer-events-none`}
                          style={{ color: s.labelColor }}
                        >
                          {getCellLabel(type)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-center">
          <div className="flex gap-1.5" id="letter-rack">
            {Array.from({ length: 7 }, (_, i) => {
              const letter = rackLetters[i];
              if (letter) {
                return (
                  <div
                    key={i}
                    className="w-[52px] h-[60px] flex items-center justify-center rounded-[7px] relative border-2 border-transparent"
                    style={{
                      background: letter === " " ? "rgb(255, 255, 255)" : LETTER_COLORS[letter] || "#999",
                      // boxShadow: "inset 0 -3px 0 rgba(0,0,0,0.12), 0 2px 8px rgba(0,0,0,0.10)",
                      color: "rgb(0, 0, 0)",
                    }}
                  >
                    <span
                      className="text-2xl font-extrabold"
                      style={{ textShadow: "0 1px 2px rgba(0,0,0,0.18)" }}
                    >
                      {letter}
                    </span>
                    <span className="absolute bottom-1 right-1.5 text-[12px] font-bold">
                      {POINTS_MAP[letter] ?? 0}
                    </span>
                  </div>
                );
              }
              return (
                <div
                  key={i}
                  className="w-[52px] h-[60px] bg-white border-2 border-gray-300 rounded-[7px] flex items-center justify-center"
                />
              );
            })}
          </div>
        </div>
      </div>

      <div
        className="w-[420px] flex-shrink-0 flex flex-col gap-6 p-6 rounded-[8px] mt-8"
        style={{
          background: "#f4f4f4",
          border: "3px solid #e0e0e0",
          boxShadow: "10px 10px 10px rgba(0,0,0,0.12)",
          height: "min(100vh, 100vw, 750px)",
        }}
      >

        <div className="flex justify-between items-end pb-6 border-b-[3px] border-[#e0e0e0]">
          <div className="flex flex-col">
            <span className="text-[12px] uppercase tracking-widest text-gray-500 mb-1.5 font-bold">Human</span>
            <span className="text-4xl font-light text-gray-900 leading-none">{humanScore}</span>
            <span className="text-[10px] text-gray-400 mt-1.5">{humanTiles.length} tiles</span>
          </div>

          <div className="flex flex-col items-center relative">
            {verifying && <span className="absolute -top-5 text-[9px] uppercase tracking-wider text-amber-500 font-semibold animate-pulse">Verifying…</span>}
            <div className="flex items-center gap-1.5 mb-3">
              <span className={`w-1.5 h-1.5 rounded-full ${currentTurn === "human" ? "bg-blue-500" : "bg-red-500"}`} />
              <span className="text-[11px] uppercase tracking-widest text-gray-500 font-bold">Turn {turnNumber}</span>
            </div>
            <div className={`flex rounded-full overflow-hidden shadow-sm transition-all border-[1.5px] ${currentTurn === "human" ? "border-gray-900" : "border-[#e0e0e0]"}`}>
              <button
                onClick={skipTurn}
                disabled={currentTurn !== "human"}
                className={`px-3 py-1.5 text-[11px] font-bold transition-all whitespace-nowrap ${currentTurn === "human"
                  ? "bg-white text-gray-700 hover:bg-gray-100 active:bg-gray-200"
                  : "bg-white text-gray-300 cursor-not-allowed"
                  }`}
              >
                SKIP
              </button>
              <button
                onClick={handleScanBoardClick}
                disabled={currentTurn !== "human" || isScanning}
                className={`px-5 py-2 text-[11px] font-bold transition-all whitespace-nowrap border-l-[1.5px] ${currentTurn === "human"
                  ? "bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800 border-gray-900"
                  : "bg-white text-gray-300 cursor-not-allowed border-[#e0e0e0]"
                  }`}
              >
                {isScanning ? "SCANNING..." : "SCAN BOARD"}
              </button>
              <button
                onClick={handleEndTurnClick}
                disabled={currentTurn !== "human" || isScanning}
                className={`px-5 py-2 text-[11px] font-bold transition-all whitespace-nowrap border-l-[1.5px] ${currentTurn === "human"
                  ? "bg-gray-900 text-white hover:bg-gray-800 active:bg-gray-950 border-gray-900"
                  : "bg-white text-gray-400 cursor-not-allowed border-[#e0e0e0]"
                  }`}
              >
                {currentTurn === "human" ? "END TURN" : "AI THINKING"}
              </button>
            </div>
            {(pendingTiles.length > 0 || isScanning) && (
              <span className="text-[10px] text-gray-500 mt-2 absolute -bottom-5 whitespace-nowrap font-medium">
                {isScanning ? "Waiting for physical board..." : `+${calculateTurnPoints(pendingTiles, board)} pending`}
              </span>
            )}
          </div>

          <div className="flex flex-col text-right">
            <span className="text-[12px] uppercase tracking-widest text-gray-500 mb-1.5 font-bold">AI</span>
            <span className="text-4xl font-light text-gray-900 leading-none">{aiScore}</span>
            <span className="text-[10px] text-gray-400 mt-1.5">{aiTiles.length} tiles</span>
          </div>
        </div>

        <div className="flex flex-col flex-1 min-h-[100px] overflow-hidden">
          <span className="text-[12px] font-bold text-gray-500 uppercase tracking-widest mb-4">History</span>
          <div className="flex-1 overflow-y-auto pr-2 space-y-4">
            {moves.length === 0 ? (
              <div className="text-xs text-gray-400 font-light">No moves yet.</div>
            ) : (
              [...moves].reverse().map((move, idx) => (
                <div key={idx} className="flex items-start gap-3 group">
                  <span className={`mt-1.5 w-1.5 h-1.5 rounded-full flex-shrink-0 ${move.player === "human" ? "bg-blue-400" : "bg-red-400"
                    }`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-medium text-gray-700">
                        {move.player === "human" ? "Human" : "AI"}
                      </span>
                      <span className="text-xs font-semibold text-gray-900">+{move.totalPoints}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {move.tiles.map((t, ti) => (
                        <span key={ti} className="text-[10px] font-medium text-gray-700 bg-white border border-[#e0e0e0] px-1.5 py-0.5 rounded-[4px] shadow-sm">
                          {t.letter} <span className="text-[8px] text-gray-400 ml-0.5">{ROW_LABELS[t.row]}{t.col + 1}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="flex flex-col pb-2">
          <span className="text-[12px] font-bold text-gray-500 uppercase tracking-widest mb-3">Board Tiles</span>
          <div className="flex flex-col gap-4 max-h-[150px] overflow-y-auto pr-2">
            {humanTiles.length > 0 && (
              <div>
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2 block">Human</span>
                <div className="flex flex-wrap gap-1">
                  {humanTiles.map((t, i) => (
                    <span key={i} className="text-[10px] font-medium text-gray-600 bg-white px-1.5 py-0.5 rounded-[4px] border border-blue-200 shadow-sm hover:border-blue-400 transition-colors cursor-default" title={t.pos}>
                      {t.letter} <span className="opacity-40 ml-0.5 text-[8px]">{t.pts}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
            {aiTiles.length > 0 && (
              <div>
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2 block">AI</span>
                <div className="flex flex-wrap gap-1">
                  {aiTiles.map((t, i) => (
                    <span key={i} className="text-[10px] font-medium text-gray-600 bg-white px-1.5 py-0.5 rounded-[4px] border border-red-200 shadow-sm hover:border-red-400 transition-colors cursor-default" title={t.pos}>
                      {t.letter} <span className="opacity-40 ml-0.5 text-[8px]">{t.pts}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
            {humanTiles.length === 0 && aiTiles.length === 0 && (
              <div className="text-xs text-gray-400 font-light">Board is empty.</div>
            )}
          </div>
        </div>

      </div>
    </main>
  );
}