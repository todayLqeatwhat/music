export interface Song {
  id: string;
  artist: string;
  title: string;
  weight: number;
}

export interface VibeAnalysis {
  bpm: number;
  scale: string;
  mood: string;
  instruments: string[];
  description: string;
  recommendedInstrumental: 'pop' | 'rnb' | 'rock' | 'lofi' | 'electronic';
}

export interface GeneratedSong {
  title: string;
  lyrics: string;
  vibeDescription: string;
  audioUrl?: string;
}
