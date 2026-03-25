import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Music, 
  Plus, 
  Trash2, 
  Sparkles, 
  Play, 
  Pause, 
  Download, 
  RotateCcw,
  Volume2,
  Waves,
  Mic2,
  Settings2,
  Search
} from 'lucide-react';
import { Song, VibeAnalysis, GeneratedSong } from './types';
import { analyzeSongs, generateVibeMix, generateVocalPreview } from './services/geminiService';
import { cn } from './lib/utils';
import confetti from 'canvas-confetti';
import { BGM_MAP } from './constants';

export default function App() {
  const [songs, setSongs] = useState<Song[]>([
    { id: '1', artist: 'Jay Chou', title: 'Nocturne', weight: 50 },
    { id: '2', artist: 'Linkin Park', title: 'Numb', weight: 50 },
  ]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [step, setStep] = useState<'input' | 'generating' | 'result'>('input');
  const [analysis, setAnalysis] = useState<VibeAnalysis | null>(null);
  const [result, setResult] = useState<GeneratedSong | null>(null);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isAudioLoading, setIsAudioLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [activeLineIndex, setActiveLineIndex] = useState(-1);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const bgmRef = useRef<HTMLAudioElement | null>(null);
  const lyricsContainerRef = useRef<HTMLDivElement>(null);

  const lyricLines = result?.lyrics.split('\n').filter(line => line.trim() !== '') || [];

  useEffect(() => {
    // Reset audio when result changes
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (bgmRef.current) {
      bgmRef.current.pause();
      bgmRef.current = null;
    }
    setIsPlaying(false);
    setCurrentTime(0);
  }, [result]);

  useEffect(() => {
    if (isPlaying && duration > 0) {
      const progress = currentTime / duration;
      const index = Math.floor(progress * lyricLines.length);
      if (index !== activeLineIndex) {
        setActiveLineIndex(index);
        // Auto-scroll logic
        const activeElement = document.getElementById(`lyric-line-${index}`);
        if (activeElement && lyricsContainerRef.current) {
          activeElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    }
  }, [currentTime, duration, isPlaying, lyricLines.length]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (bgmRef.current) {
        bgmRef.current.pause();
        bgmRef.current = null;
      }
    };
  }, []);

  const formatTime = (time: number) => {
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const togglePlay = async () => {
    if (!result || !analysis) return;

    if (!audioRef.current) {
      setIsAudioLoading(true);
      try {
        const audioUrl = await generateVocalPreview(result.lyrics);
        const audio = new Audio(audioUrl);
        audioRef.current = audio;
        
        audio.onended = () => {
          setIsPlaying(false);
          if (bgmRef.current) bgmRef.current.pause();
        };
        audio.ontimeupdate = () => setCurrentTime(audio.currentTime || 0);
        
        // Initialize BGM
        const bgmUrl = BGM_MAP[analysis.recommendedInstrumental] || BGM_MAP.pop;
        const bgm = new Audio(bgmUrl);
        bgm.loop = true;
        bgm.volume = 0.3; // Lower volume for BGM
        bgmRef.current = bgm;

        // Wait for metadata to load to get duration
        await new Promise((resolve, reject) => {
          audio.onloadedmetadata = () => {
            setDuration(audio.duration || 0);
            resolve(null);
          };
          audio.onerror = (e) => reject(e);
          // Fallback if metadata already loaded
          if (audio.readyState >= 1) {
            setDuration(audio.duration || 0);
            resolve(null);
          }
        });
      } catch (error) {
        console.error("Failed to generate audio:", error);
        alert("Audio generation failed. Please try again.");
        setIsAudioLoading(false);
        return;
      } finally {
        setIsAudioLoading(false);
      }
    }

    if (isPlaying) {
      audioRef.current.pause();
      if (bgmRef.current) bgmRef.current.pause();
      setIsPlaying(false);
    } else {
      try {
        await audioRef.current.play();
        if (bgmRef.current) await bgmRef.current.play();
        setIsPlaying(true);
      } catch (err) {
        console.error("Audio playback failed:", err);
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const addSong = () => {
    if (songs.length < 3) {
      setSongs([...songs, { id: Math.random().toString(36).substr(2, 9), artist: '', title: '', weight: 30 }]);
    }
  };

  const removeSong = (id: string) => {
    setSongs(songs.filter(s => s.id !== id));
  };

  const updateSong = (id: string, field: keyof Song, value: string | number) => {
    setSongs(songs.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const handleGenerate = async () => {
    if (songs.some(s => !s.artist || !s.title)) {
      alert('Please fill in all song details');
      return;
    }

    setIsGenerating(true);
    setStep('generating');
    setProgress(10);
    setStatusText('Analyzing song vibes...');

    try {
      const vibeAnalysis = await analyzeSongs(songs);
      setAnalysis(vibeAnalysis);
      setProgress(40);
      setStatusText('Fusing style characteristics...');

      const generated = await generateVibeMix(vibeAnalysis, songs);
      setResult(generated);
      setProgress(80);
      setStatusText('Rendering audio stream...');

      // Simulate final rendering
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      setProgress(100);
      setStep('result');
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#FF4E00', '#FFFFFF', '#3a1510']
      });
    } catch (error) {
      console.error(error);
      alert('Generation failed. Please try again.');
      setStep('input');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0502] text-white font-sans selection:bg-[#ff4e00] selection:text-white overflow-x-hidden">
      {/* Atmospheric Background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-[#3a1510] rounded-full blur-[120px] opacity-40 animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-[#ff4e00] rounded-full blur-[120px] opacity-20" />
      </div>

      <main className="relative z-10 max-w-4xl mx-auto px-6 py-12 md:py-24">
        <header className="mb-16 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/10 bg-white/5 text-[10px] uppercase tracking-[0.2em] mb-6"
          >
            <Sparkles className="w-3 h-3 text-[#ff4e00]" />
            AI-Powered Style Fusion
          </motion.div>
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-6xl md:text-8xl font-bold tracking-tighter mb-4"
          >
            VibeMix <span className="text-[#ff4e00]">AI</span>
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="text-white/50 text-lg max-w-xl mx-auto"
          >
            Blend the souls of your favorite tracks into a completely original masterpiece.
          </motion.p>
        </header>

        <AnimatePresence mode="wait">
          {step === 'input' && (
            <motion.section
              key="input"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              className="space-y-8"
            >
              <div className="grid gap-4">
                {songs.map((song, index) => (
                  <motion.div 
                    key={song.id}
                    layout
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="group relative bg-white/5 border border-white/10 rounded-2xl p-6 hover:bg-white/[0.08] transition-all"
                  >
                    <div className="flex flex-col md:flex-row gap-4 items-end">
                      <div className="flex-1 w-full space-y-1">
                        <label className="text-[10px] uppercase tracking-widest text-white/40 ml-1">Artist</label>
                        <input 
                          type="text"
                          value={song.artist}
                          onChange={(e) => updateSong(song.id, 'artist', e.target.value)}
                          placeholder="e.target.value"
                          className="w-full bg-transparent border-b border-white/10 py-2 focus:border-[#ff4e00] outline-none transition-colors text-xl font-medium"
                        />
                      </div>
                      <div className="flex-1 w-full space-y-1">
                        <label className="text-[10px] uppercase tracking-widest text-white/40 ml-1">Song Title</label>
                        <input 
                          type="text"
                          value={song.title}
                          onChange={(e) => updateSong(song.id, 'title', e.target.value)}
                          placeholder="e.target.value"
                          className="w-full bg-transparent border-b border-white/10 py-2 focus:border-[#ff4e00] outline-none transition-colors text-xl font-medium"
                        />
                      </div>
                      <div className="w-full md:w-32 space-y-1">
                        <label className="text-[10px] uppercase tracking-widest text-white/40 ml-1">Weight ({song.weight}%)</label>
                        <input 
                          type="range"
                          min="0"
                          max="100"
                          value={song.weight}
                          onChange={(e) => updateSong(song.id, 'weight', parseInt(e.target.value))}
                          className="w-full accent-[#ff4e00] h-2 bg-white/10 rounded-lg appearance-none cursor-pointer"
                        />
                      </div>
                      {songs.length > 1 && (
                        <button 
                          onClick={() => removeSong(song.id)}
                          className="p-2 text-white/20 hover:text-red-500 transition-colors"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      )}
                    </div>
                  </motion.div>
                ))}

                {songs.length < 3 && (
                  <button 
                    onClick={addSong}
                    className="w-full py-4 border-2 border-dashed border-white/10 rounded-2xl text-white/30 hover:text-white hover:border-white/30 transition-all flex items-center justify-center gap-2 group"
                  >
                    <Plus className="w-5 h-5 group-hover:rotate-90 transition-transform" />
                    Add Reference Track
                  </button>
                )}
              </div>

              <div className="flex justify-center pt-8">
                <button
                  onClick={handleGenerate}
                  disabled={isGenerating}
                  className="group relative px-12 py-5 bg-[#ff4e00] text-white rounded-full font-bold text-xl overflow-hidden shadow-[0_0_40px_rgba(255,78,0,0.3)] hover:shadow-[0_0_60px_rgba(255,78,0,0.5)] transition-all active:scale-95"
                >
                  <span className="relative z-10 flex items-center gap-3">
                    Vibe It!
                    <Sparkles className="w-6 h-6 animate-pulse" />
                  </span>
                  <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
                </button>
              </div>
            </motion.section>
          )}

          {step === 'generating' && (
            <motion.section
              key="generating"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center py-20 space-y-12"
            >
              <div className="relative w-48 h-48">
                <div className="absolute inset-0 border-4 border-white/5 rounded-full" />
                <svg className="w-full h-full -rotate-90">
                  <circle
                    cx="96"
                    cy="96"
                    r="92"
                    fill="none"
                    stroke="#ff4e00"
                    strokeWidth="8"
                    strokeDasharray={2 * Math.PI * 92}
                    strokeDashoffset={2 * Math.PI * 92 * (1 - progress / 100)}
                    className="transition-all duration-500 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <Waves className="w-12 h-12 text-[#ff4e00] animate-bounce" />
                </div>
              </div>
              
              <div className="text-center space-y-4">
                <h2 className="text-3xl font-bold tracking-tight">{statusText}</h2>
                <div className="flex gap-2 justify-center">
                  {[0, 1, 2].map(i => (
                    <motion.div
                      key={i}
                      animate={{ scale: [1, 1.5, 1], opacity: [0.3, 1, 0.3] }}
                      transition={{ repeat: Infinity, duration: 1, delay: i * 0.2 }}
                      className="w-2 h-2 bg-[#ff4e00] rounded-full"
                    />
                  ))}
                </div>
              </div>
            </motion.section>
          )}

          {step === 'result' && result && (
            <motion.section
              key="result"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-12"
            >
              <div className="bg-white/5 border border-white/10 rounded-3xl p-8 md:p-12 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-10">
                  <Music className="w-32 h-32" />
                </div>
                
                <div className="relative z-10 space-y-8">
                  <header>
                    <div className="text-[10px] uppercase tracking-[0.3em] text-[#ff4e00] font-bold mb-2">Original Composition</div>
                    <h2 className="text-5xl font-bold tracking-tighter">{result.title}</h2>
                  </header>

                  <div className="grid md:grid-cols-2 gap-12">
                    <div className="space-y-6">
                      <div className="flex items-center justify-between text-white/40 text-xs uppercase tracking-widest">
                        <div className="flex items-center gap-2">
                          <Mic2 className="w-4 h-4" />
                          Live Lyrics
                        </div>
                        {isPlaying && <span className="text-[#ff4e00] animate-pulse">Syncing...</span>}
                      </div>
                      <div 
                        ref={lyricsContainerRef}
                        className="max-h-[400px] overflow-y-auto pr-4 scrollbar-thin scrollbar-thumb-white/10 mask-fade-edges"
                      >
                        <div className="space-y-4 py-20">
                          {lyricLines.map((line, index) => (
                            <motion.p
                              key={index}
                              id={`lyric-line-${index}`}
                              animate={{ 
                                opacity: activeLineIndex === index ? 1 : 0.3,
                                scale: activeLineIndex === index ? 1.05 : 1,
                                color: activeLineIndex === index ? '#ffffff' : '#ffffff80'
                              }}
                              className={cn(
                                "font-serif italic text-2xl leading-relaxed transition-all duration-500 text-center",
                                activeLineIndex === index && "text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.3)]"
                              )}
                            >
                              {line}
                            </motion.p>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-8">
                      <div className="space-y-6">
                        <div className="flex items-center gap-2 text-white/40 text-xs uppercase tracking-widest">
                          <Settings2 className="w-4 h-4" />
                          Vibe Profile
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="bg-white/5 rounded-2xl p-4 border border-white/5">
                            <div className="text-[10px] text-white/30 uppercase mb-1">BPM</div>
                            <div className="text-2xl font-mono">{analysis?.bpm}</div>
                          </div>
                          <div className="bg-white/5 rounded-2xl p-4 border border-white/5">
                            <div className="text-[10px] text-white/30 uppercase mb-1">Scale</div>
                            <div className="text-2xl font-mono">{analysis?.scale}</div>
                          </div>
                          <div className="bg-white/5 rounded-2xl p-4 border border-white/5 col-span-2">
                            <div className="text-[10px] text-white/30 uppercase mb-1">Instrumental Vibe</div>
                            <div className="text-2xl font-mono capitalize">{analysis?.recommendedInstrumental}</div>
                          </div>
                        </div>
                        <div className="bg-white/5 rounded-2xl p-6 border border-white/5 space-y-4">
                          <div className="text-[10px] text-white/30 uppercase">Instruments</div>
                          <div className="flex flex-wrap gap-2">
                            {analysis?.instruments.map(inst => (
                              <span key={inst} className="px-3 py-1 bg-white/10 rounded-full text-xs">{inst}</span>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="pt-8 space-y-6">
                        <div className="space-y-4">
                          <div className="flex justify-between text-[10px] uppercase tracking-widest text-white/40">
                            <span>{formatTime(currentTime)}</span>
                            <span>{formatTime(duration)}</span>
                          </div>
                          <input 
                            type="range"
                            min="0"
                            max={duration || 100}
                            value={currentTime}
                            onChange={handleSeek}
                            className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-[#ff4e00]"
                          />
                        </div>

                        <div className="h-24 bg-white/5 rounded-2xl flex items-center justify-center border border-white/5 relative overflow-hidden group">
                          <div className="absolute inset-0 flex items-center justify-around opacity-20 group-hover:opacity-40 transition-opacity">
                            {[...Array(20)].map((_, i) => (
                              <motion.div
                                key={i}
                                animate={{ height: isPlaying ? [20, 60, 20] : 20 }}
                                transition={{ repeat: Infinity, duration: 1 + Math.random(), delay: Math.random() }}
                                className="w-1 bg-[#ff4e00] rounded-full"
                              />
                            ))}
                          </div>
                          <button 
                            onClick={togglePlay}
                            disabled={isAudioLoading}
                            className="relative z-10 w-12 h-12 bg-[#ff4e00] rounded-full flex items-center justify-center hover:scale-110 transition-transform disabled:opacity-50"
                          >
                            {isAudioLoading ? (
                              <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : isPlaying ? (
                              <Pause className="w-6 h-6 fill-white" />
                            ) : (
                              <Play className="w-6 h-6 fill-white ml-1" />
                            )}
                          </button>
                        </div>
                        <div className="flex gap-4">
                          <button className="flex-1 py-4 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center gap-2 transition-all">
                            <Download className="w-5 h-5" />
                            Export MP3
                          </button>
                          <button 
                            onClick={() => {
                              if (audioRef.current) {
                                audioRef.current.pause();
                                setIsPlaying(false);
                              }
                              setStep('input');
                            }}
                            className="w-14 h-14 bg-white/5 hover:bg-white/10 rounded-full flex items-center justify-center transition-all"
                          >
                            <RotateCcw className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Fusion Logic Section */}
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.5 }}
                    className="mt-12 pt-12 border-t border-white/5 space-y-6"
                  >
                    <div className="flex items-center gap-2 text-white/40 text-xs uppercase tracking-widest">
                      <Sparkles className="w-4 h-4" />
                      Fusion Logic
                    </div>
                    <p className="text-white/60 leading-relaxed font-serif italic text-lg">
                      {result.vibeDescription}
                    </p>
                  </motion.div>
                </div>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      <footer className="max-w-4xl mx-auto px-6 py-12 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-6 text-white/20 text-[10px] uppercase tracking-[0.2em]">
        <div>© 2026 VibeMix AI • Powered by Gemini</div>
        <div className="flex gap-8">
          <a href="#" className="hover:text-white transition-colors">Privacy</a>
          <a href="#" className="hover:text-white transition-colors">Terms</a>
          <a href="#" className="hover:text-white transition-colors">API</a>
        </div>
      </footer>
    </div>
  );
}
