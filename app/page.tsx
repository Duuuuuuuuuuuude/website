"use client";

import React, { useState, useCallback } from "react";

const LETTER_COLORS: Record<string, string> = {
  A: "#e8b830", E: "#e8b830",
  I: "#7cb342", İ: "#7cb342", Y: "#7cb342",
  O: "#5c9fd4", U: "#5c9fd4",
  Ö: "#ab7fc7", Ü: "#ab7fc7",
  B: "#ef8c3b", C: "#ef8c3b", Ç: "#ef8c3b", D: "#ef8c3b", F: "#ef8c3b",
  G: "#4caf50", Ğ: "#4caf50", H: "#4caf50", J: "#4caf50", K: "#4caf50",
  L: "#42a5f5", M: "#42a5f5", N: "#42a5f5", P: "#42a5f5", R: "#42a5f5",
  S: "#e57390", Ş: "#e57390", T: "#e57390", V: "#e57390", Z: "#e57390",
};

const POINTS_MAP: Record<string, number> = {
  A: 1, B: 3, C: 4, Ç: 4, D: 3, E: 1, F: 7, G: 5, Ğ: 8, H: 5,
  I: 2, İ: 1, J: 10, K: 1, L: 1, M: 2, N: 1, O: 2, Ö: 7, P: 5,
  R: 1, S: 2, Ş: 4, T: 1, U: 2, Ü: 3, V: 7, Y: 3, Z: 4,
};

type CellType = "" | "tw" | "dw" | "tl" | "dl" | "star";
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

interface PlacedTile { letter: string; points: number; isBlank: boolean; }

export default function ScrabbleSolver() {
  const [board, setBoard] = useState<(PlacedTile | null)[][]>(
    Array.from({ length: 15 }, () => Array(15).fill(null))
  );
  const [rackLetters, setRackLetters] = useState<string[]>([]);

  const placeTile = useCallback((row: number, col: number, letter: string, isBlank = false) => {
    const upper = letter.toUpperCase();
    setBoard((prev) => {
      const next = prev.map((r) => [...r]);
      next[row][col] = { letter: upper, points: isBlank ? 0 : (POINTS_MAP[upper] ?? 0), isBlank };
      return next;
    });
  }, []);

  const removeTile = useCallback((row: number, col: number) => {
    setBoard((prev) => {
      const next = prev.map((r) => [...r]);
      next[row][col] = null;
      return next;
    });
  }, []);

  const setRack = useCallback((letters: string[]) => {
    setRackLetters(letters.map((l) => l.toUpperCase()).slice(0, 7));
  }, []);

  const getBoardJson = useCallback(() => {
    const boardJson = board.map((row, y) =>
      row.map((tile, x) => ({
        isEmpty: tile === null,
        tile: tile
          ? { character: tile.letter.toLowerCase(), isBlank: tile.isBlank }
          : null,
        x,
        y,
      }))
    );
    return {
      board: boardJson,
      characters: rackLetters.map((l) => l.toLowerCase()),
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
          newBoard[cell.y][cell.x] = {
            letter,
            points: isBlank ? 0 : (POINTS_MAP[letter] ?? 0),
            isBlank,
          };
        }
      }
    }
    setBoard(newBoard);
    if (json.characters) {
      setRackLetters(json.characters.map((c: string) => c.toUpperCase()).slice(0, 7));
    }
  }, []);

  if (typeof window !== "undefined") {
    const w = window as any;
    w.placeTile = placeTile;
    w.removeTile = removeTile;
    w.setRack = setRack;
    w.getBoardJson = getBoardJson;
    w.loadBoardJson = loadBoardJson;
  }

  return (
    <main className="flex flex-col items-center justify-center min-h-screen p-4 gap-5">
      <div className="flex items-center justify-center">
        <div
          id="scrabble-board"
          className="grid gap-[2px] rounded-lg p-[3px]"
          style={{
            gridTemplateColumns: "30px repeat(15, 1fr)",
            gridTemplateRows: "30px repeat(15, 1fr)",
            background: "#f4f4f4",
            border: "3px solid #e0e0e0",
            width: "min(75vh, 85vw, 720px)",
            height: "min(75vh, 85vw, 720px)",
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
                return (
                  <div
                    key={`${r}-${c}`}
                    className="relative flex items-center justify-center rounded-[3px] overflow-hidden transition-all duration-150"
                    style={{ background: s.bg }}
                    title={`${ROW_LABELS[r]}${c + 1}`}
                  >
                    {tile ? (
                      <div
                        className="absolute inset-[1px] flex items-center justify-center rounded-[3px] text-[16px] font-extrabold text-white z-[1]"
                        style={{
                          background: tile.isBlank ? "rgb(255, 255, 255)" : (LETTER_COLORS[tile.letter] || "#999"),
                          color: tile.isBlank ? "rgb(0, 0, 0)" : "rgb(255, 255, 255)",
                          textShadow: "0 1px 2px rgba(0,0,0,0.18)",
                          boxShadow: "inset 0 -2px 0 rgba(0,0,0,0.12), 0 1px 3px rgba(0,0,0,0.10)",
                        }}
                      >
                        {tile.letter}
                        <span className="absolute bottom-[1px] right-[3px] text-[10px] font-bold">
                          {tile.points}
                        </span>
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
                    background: letter === ' ' ? "rgb(255, 255, 255)" : LETTER_COLORS[letter] || "#999",
                    boxShadow: "inset 0 -3px 0 rgba(0,0,0,0.12), 0 2px 8px rgba(0,0,0,0.10)",
                    color: letter === ' ' ? "rgb(0, 0, 0)" : "rgb(255, 255, 255)",
                  }}
                >
                  <span
                    className="text-2xl font-extrabold text-white"
                    style={{ textShadow: "0 1px 2px rgba(0,0,0,0.18)" }}
                  >
                    {letter}
                  </span>
                  <span className="absolute bottom-1 right-1.5 text-[10px] font-bold">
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
    </main>
  );
}
