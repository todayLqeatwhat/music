import { GoogleGenAI, Type, Modality } from "@google/genai";
import { Song, VibeAnalysis, GeneratedSong } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function generateVocalPreview(lyrics: string): Promise<string> {
  const model = "gemini-2.5-flash-preview-tts";
  
  const previewText = lyrics.slice(0, 400);

  const response = await ai.models.generateContent({
    model,
    contents: [{ parts: [{ text: `Sing these lyrics with a professional pop vibe: ${previewText}` }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Kore' },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) throw new Error("Failed to generate vocal preview");
  
  // Convert PCM to WAV for browser playback
  return pcmToWav(base64Audio, 24000);
}

function pcmToWav(pcmBase64: string, sampleRate: number): string {
  const pcmData = Uint8Array.from(atob(pcmBase64), c => c.charCodeAt(0));
  const wavHeader = new ArrayBuffer(44);
  const view = new DataView(wavHeader);

  // RIFF identifier
  view.setUint32(0, 0x52494646, false);
  // file length
  view.setUint32(4, 36 + pcmData.length, true);
  // RIFF type
  view.setUint32(8, 0x57415645, false);
  // format chunk identifier
  view.setUint32(12, 0x666d7420, false);
  // format chunk length
  view.setUint32(16, 16, true);
  // sample format (1 for PCM)
  view.setUint16(20, 1, true);
  // channel count (1 for mono)
  view.setUint16(22, 1, true);
  // sample rate
  view.setUint32(24, sampleRate, true);
  // byte rate (sampleRate * blockAlign)
  view.setUint32(28, sampleRate * 2, true);
  // block align (channels * bytesPerSample)
  view.setUint16(32, 2, true);
  // bits per sample
  view.setUint16(34, 16, true);
  // data chunk identifier
  view.setUint32(36, 0x64617461, false);
  // data chunk length
  view.setUint32(40, pcmData.length, true);

  const wavBlob = new Blob([wavHeader, pcmData], { type: 'audio/wav' });
  return URL.createObjectURL(wavBlob);
}

export async function analyzeSongs(songs: Song[]): Promise<VibeAnalysis> {
  const model = "gemini-3-flash-preview";
  const songList = songs.map(s => `${s.title} by ${s.artist} (Weight: ${s.weight}%)`).join(", ");
  
  const prompt = `Analyze the musical style and "vibe" of these songs: ${songList}. 
  Provide a weighted average analysis of their BPM, Scale (e.g., C Major), Mood, Instruments, and a combined Vibe Description.
  Use Google Search to find accurate musical characteristics for these specific songs.`;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          bpm: { type: Type.NUMBER },
          scale: { type: Type.STRING },
          mood: { type: Type.STRING },
          instruments: { type: Type.ARRAY, items: { type: Type.STRING } },
          description: { type: Type.STRING },
          recommendedInstrumental: { 
            type: Type.STRING, 
            enum: ['pop', 'rnb', 'rock', 'lofi', 'electronic'],
            description: "The best matching instrumental vibe for this mix"
          }
        },
        required: ["bpm", "scale", "mood", "instruments", "description", "recommendedInstrumental"]
      }
    }
  });

  return JSON.parse(response.text);
}

export async function generateVibeMix(analysis: VibeAnalysis, songs: Song[]): Promise<GeneratedSong> {
  const model = "gemini-3.1-pro-preview";
  const songContext = songs.map(s => `"${s.title}" by ${s.artist} (Weight: ${s.weight}%)`).join(", ");
  
  const prompt = `You are a world-class music producer and songwriter. 
  Your task is to create a NEW, ORIGINAL song that is a perfect FUSION of these reference tracks: ${songContext}.
  
  Use the following analyzed vibe as your technical foundation:
  - BPM: ${analysis.bpm}
  - Scale: ${analysis.scale}
  - Mood: ${analysis.mood}
  - Instruments: ${analysis.instruments.join(", ")}
  - Overall Vibe: ${analysis.description}

  REQUIREMENTS:
  1. TITLE: Create a striking title that reflects the blend of these styles.
  2. LYRICS: Write full, poetic lyrics. The lyrics MUST blend the themes and lyrical styles of the reference artists. 
     Structure: [Verse 1], [Chorus], [Verse 2], [Chorus], [Bridge], [Outro].
  3. VIBE DESCRIPTION: Write a highly detailed paragraph describing how the musical elements (rhythm, melody, texture) of the reference songs were fused into this new composition.
  
  The output MUST be a valid JSON object matching the requested schema.`;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          lyrics: { type: Type.STRING },
          vibeDescription: { type: Type.STRING }
        },
        required: ["title", "lyrics", "vibeDescription"]
      }
    }
  });

  const result = JSON.parse(response.text);
  if (!result.lyrics || result.lyrics.length < 50) {
    throw new Error("Failed to generate substantial lyrics.");
  }
  return result;
}
