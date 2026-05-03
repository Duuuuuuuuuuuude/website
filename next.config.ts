import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ['unzipper', '@scrabble-solver/dictionaries', '@scrabble-solver/word-lists'],
};

export default nextConfig;
