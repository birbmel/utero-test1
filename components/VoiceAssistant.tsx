
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Blob } from '@google/genai';
import { encode, decode, decodeAudioData } from '../services/audioUtils';
import type { TranscriptEntry } from '../types';

// FIX: The `LiveSession` type is not exported from `@google/genai`.
// A local interface is defined here based on its usage in this component
// to fix the import error and maintain type safety.
interface LiveSession {
    close(): void;
    sendRealtimeInput(input: { media: Blob }): void;
}

// Icons
const MicrophoneIcon = ({ className }: { className?: string }) => (
    <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
    </svg>
);
const StopIcon = ({ className }: { className?: string }) => (
     <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
        <path fillRule="evenodd" d="M4.5 7.5a3 3 0 013-3h9a3 3 0 013 3v9a3 3 0 01-3 3h-9a3 3 0 01-3-3v-9z" clipRule="evenodd" />
    </svg>
);
const CloseIcon = ({ className }: { className?: string }) => (
    <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
    </svg>
);

type VoiceStatus = 'idle' | 'connecting' | 'listening' | 'speaking' | 'error';

const VoiceAssistant: React.FC = () => {
    const [isActive, setIsActive] = useState(false);
    const [status, setStatus] = useState<VoiceStatus>('idle');
    const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
    
    // Using refs for resources that need to be cleaned up
    const sessionPromiseRef = useRef<Promise<LiveSession> | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const inputAudioContextRef = useRef<AudioContext | null>(null);
    const outputAudioContextRef = useRef<AudioContext | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
    const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
    const nextStartTimeRef = useRef<number>(0);
    const aiRef = useRef<GoogleGenAI | null>(null);
    const chatContainerRef = useRef<HTMLDivElement>(null);


    useEffect(() => {
        // Scroll to the bottom of the transcript
        if (chatContainerRef.current) {
            chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
        }
    }, [transcript]);


    const cleanup = useCallback(() => {
        console.log('Cleaning up resources...');
        sessionPromiseRef.current?.then(session => session.close());
        sessionPromiseRef.current = null;

        streamRef.current?.getTracks().forEach(track => track.stop());
        streamRef.current = null;
        
        scriptProcessorRef.current?.disconnect();
        scriptProcessorRef.current = null;

        if (inputAudioContextRef.current && inputAudioContextRef.current.state !== 'closed') {
            inputAudioContextRef.current.close();
        }
        inputAudioContextRef.current = null;
        
        if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
           outputAudioContextRef.current.close();
        }
        outputAudioContextRef.current = null;

        sourcesRef.current.forEach(source => source.stop());
        sourcesRef.current.clear();
        nextStartTimeRef.current = 0;

        setStatus('idle');
    }, []);

    const stopSession = () => {
        setIsActive(false);
        cleanup();
    };
    
    const startSession = async () => {
        if (isActive) return;

        setIsActive(true);
        setStatus('connecting');
        setTranscript([]);

        try {
            // Get microphone permissions and stream
            streamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            // Initialize AudioContexts
            inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
            outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            
            if (!aiRef.current) {
                aiRef.current = new GoogleGenAI({ apiKey: process.env.API_KEY! });
            }
            
            let currentInputTranscription = '';
            let currentOutputTranscription = '';

            sessionPromiseRef.current = aiRef.current.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                config: {
                    responseModalities: [Modality.AUDIO],
                    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
                    systemInstruction: 'You are Utero, a friendly and knowledgeable period and wellness assistant. Provide helpful information about menstrual cycles, symptoms, nutrition, and well-being in a supportive, conversational tone. Keep answers concise and easy to understand.',
                    inputAudioTranscription: {},
                    outputAudioTranscription: {},
                },
                callbacks: {
                    onopen: () => {
                        console.log('Session opened.');
                        setStatus('listening');

                        const source = inputAudioContextRef.current!.createMediaStreamSource(streamRef.current!);
                        const scriptProcessor = inputAudioContextRef.current!.createScriptProcessor(4096, 1, 1);
                        scriptProcessorRef.current = scriptProcessor;

                        scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
                            const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                            const l = inputData.length;
                            const int16 = new Int16Array(l);
                            for (let i = 0; i < l; i++) {
                                int16[i] = inputData[i] * 32768;
                            }
                            const pcmBlob: Blob = {
                                data: encode(new Uint8Array(int16.buffer)),
                                mimeType: 'audio/pcm;rate=16000',
                            };
                            sessionPromiseRef.current?.then((session) => {
                                session.sendRealtimeInput({ media: pcmBlob });
                            });
                        };
                        source.connect(scriptProcessor);
                        scriptProcessor.connect(inputAudioContextRef.current!.destination);
                    },
                    onmessage: async (message: LiveServerMessage) => {
                        const serverContent = message.serverContent;
                        // Handle transcription
                        if (serverContent?.inputTranscription) {
                            const text = serverContent.inputTranscription.text;
                            currentInputTranscription += text;
                            setTranscript(prev => {
                                const last = prev[prev.length - 1];
                                if (last?.source === 'user') {
                                    return [...prev.slice(0, -1), { ...last, text: currentInputTranscription }];
                                }
                                return [...prev, { source: 'user', text: currentInputTranscription }];
                            });
                        }
                        if (serverContent?.outputTranscription) {
                            const text = serverContent.outputTranscription.text;
                             currentOutputTranscription += text;
                            setStatus('speaking');
                            setTranscript(prev => {
                                const last = prev[prev.length - 1];
                                if (last?.source === 'model') {
                                    return [...prev.slice(0, -1), { ...last, text: currentOutputTranscription }];
                                }
                                return [...prev, { source: 'model', text: currentOutputTranscription }];
                            });
                        }
                         if (serverContent?.turnComplete) {
                            currentInputTranscription = '';
                            currentOutputTranscription = '';
                            setStatus('listening');
                        }

                        // Handle audio
                        const base64Audio = serverContent?.modelTurn?.parts[0]?.inlineData?.data;
                        if (base64Audio) {
                            const outCtx = outputAudioContextRef.current!;
                            nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outCtx.currentTime);
                            const audioBuffer = await decodeAudioData(decode(base64Audio), outCtx, 24000, 1);
                            const source = outCtx.createBufferSource();
                            source.buffer = audioBuffer;
                            source.connect(outCtx.destination);
                            source.addEventListener('ended', () => {
                                sourcesRef.current.delete(source);
                                if (sourcesRef.current.size === 0) {
                                    setStatus('listening');
                                }
                            });
                            source.start(nextStartTimeRef.current);
                            nextStartTimeRef.current += audioBuffer.duration;
                            sourcesRef.current.add(source);
                        }
                    },
                    onerror: (e: ErrorEvent) => {
                        console.error('Session error:', e);
                        setStatus('error');
                    },
                    onclose: (e: CloseEvent) => {
                        console.log('Session closed.');
                        stopSession();
                    },
                }
            });

        } catch (error) {
            console.error('Failed to start session:', error);
            setStatus('error');
            setIsActive(false);
        }
    };
    
    const getStatusText = () => {
        switch(status) {
            case 'connecting': return 'Connecting...';
            case 'listening': return 'Listening...';
            case 'speaking': return 'Utero is speaking...';
            case 'error': return 'An error occurred. Please try again.';
            default: return '';
        }
    };

    return (
        <>
            <button
                onClick={isActive ? stopSession : startSession}
                className="fixed bottom-6 right-6 w-16 h-16 bg-pink-600 text-white rounded-full shadow-lg flex items-center justify-center hover:bg-pink-700 transition-transform transform hover:scale-110 z-50"
                aria-label={isActive ? "Stop voice session" : "Start voice session"}
            >
                {isActive ? <StopIcon className="w-8 h-8"/> : <MicrophoneIcon className="w-8 h-8" />}
            </button>

            {isActive && (
                <div className="fixed inset-0 bg-black bg-opacity-70 flex flex-col items-center justify-end p-4 z-40" role="dialog" aria-modal="true">
                    <div className="w-full max-w-2xl h-[80vh] bg-white rounded-t-2xl flex flex-col">
                        <header className="flex items-center justify-between p-4 border-b flex-shrink-0">
                           <div className="flex items-center space-x-2">
                            <div className={`w-3 h-3 rounded-full ${status === 'listening' || status === 'speaking' ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`}></div>
                            <span className="font-semibold text-gray-700">{getStatusText()}</span>
                           </div>
                           <button onClick={stopSession} className="p-2 text-gray-500 hover:text-gray-800"><CloseIcon className="w-6 h-6" /></button>
                        </header>
                        <main ref={chatContainerRef} className="flex-1 overflow-y-auto p-4 space-y-4">
                            {transcript.map((entry, index) => (
                                <div key={index} className={`flex ${entry.source === 'user' ? 'justify-end' : 'justify-start'}`}>
                                    <p className={`max-w-[80%] p-3 rounded-2xl ${entry.source === 'user' ? 'bg-pink-500 text-white rounded-br-none' : 'bg-gray-200 text-gray-800 rounded-bl-none'}`}>
                                        {entry.text || '...'}
                                    </p>
                                </div>
                            ))}
                        </main>
                    </div>
                </div>
            )}
        </>
    );
};

export default VoiceAssistant;