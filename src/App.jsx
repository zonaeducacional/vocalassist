import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Mic, Square, Loader2, Info, CheckCircle2, AlertCircle, Trash2, Share2, Download } from 'lucide-react';
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

function App() {
  const [worker, setWorker] = useState(null);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressText, setProgressText] = useState('');
  const [error, setError] = useState(null);

  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [userName, setUserName] = useState(localStorage.getItem('vocalAssist_userName') || '');
  const [nameInput, setNameInput] = useState('');

  const handleSaveName = (e) => {
    e.preventDefault();
    if (nameInput.trim()) {
      const name = nameInput.trim();
      localStorage.setItem('vocalAssist_userName', name);
      setUserName(name);
      
      // Voice synthesis greeting (UI Pro Max touch!)
      if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(`Bem-vindo, ${name}!`);
        utterance.lang = 'pt-BR';
        window.speechSynthesis.speak(utterance);
      }
    }
  };

  const clearTranscript = () => setTranscript('');

  const handleShare = async () => {
    if (!transcript) return;
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Transcrição do Vocal Assist',
          text: transcript,
        });
      } else {
        await navigator.clipboard.writeText(transcript);
        alert('Texto copiado para a área de transferência!');
      }
    } catch (err) {
      console.error('Erro ao compartilhar:', err);
    }
  };

  const installApp = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  // PWA Install Prompt Listener
  useEffect(() => {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    });
  }, []);

  // Inicializar o Web Worker
  useEffect(() => {
    if (!window.Worker) {
      setError("Seu navegador não suporta Web Workers.");
      return;
    }
    
    // Vite worker loader
    const whisperWorker = new Worker(new URL('./worker.js', import.meta.url), {
      type: 'module'
    });

    whisperWorker.onmessage = (event) => {
      const message = event.data;
      switch (message.type) {
        case 'progress':
          if (message.data.status === 'progress') {
            setProgress(message.data.progress);
            setProgressText(`Baixando: ${message.data.file}`);
          }
          break;
        case 'ready':
          setReady(true);
          setLoading(false);
          break;
        case 'result': {
          const now = new Date();
          const timestamp = `[${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}] `;
          setTranscript((prev) => prev + (prev ? '\n\n' : '') + timestamp + message.text);
          setIsProcessing(false);
          break;
        }
        case 'error':
          setError(message.data);
          setLoading(false);
          setIsProcessing(false);
          break;
      }
    };

    setWorker(whisperWorker);

    return () => {
      whisperWorker.terminate();
    };
  }, []);

  const loadModel = () => {
    setLoading(true);
    setError(null);
    worker.postMessage({ type: 'load' });
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = async () => {
        setIsProcessing(true);
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        
        try {
          // Converter o Blob para ArrayBuffer
          const arrayBuffer = await audioBlob.arrayBuffer();
          // Decodificar o áudio para 16kHz (necessário para o Whisper)
          const audioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
          const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
          const audioData = audioBuffer.getChannelData(0); // Mono channel Float32Array

          // Enviar para o Worker
          worker.postMessage({ type: 'process', audio: audioData });
        } catch (err) {
          setError("Erro ao processar áudio: " + err.message);
          setIsProcessing(false);
        }
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      setError("Permissão de microfone negada ou não disponível.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      setIsRecording(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background gradients */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-500/20 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-blue-500/10 blur-[120px] pointer-events-none" />

      <main className="w-full max-w-2xl flex flex-col items-center z-10 space-y-10 relative">
        
        {deferredPrompt && (
          <div className="absolute top-4 right-4 sm:right-0 z-[100]">
            <button
              onClick={installApp}
              className="flex items-center gap-2 bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2 rounded-full font-semibold shadow-lg shadow-indigo-500/30 transition-all hover:scale-105"
            >
              <Download size={18} />
              <span>Instalar App</span>
            </button>
          </div>
        )}

        {!userName ? (
          <div className="w-full glass rounded-3xl p-8 flex flex-col items-center text-center space-y-6 mt-20">
             <div className="w-20 h-20 rounded-full bg-indigo-500/20 flex items-center justify-center mb-2">
               <Mic className="text-indigo-400" size={40} />
             </div>
             <h2 className="text-3xl font-bold text-white">Como podemos te chamar?</h2>
             <form onSubmit={handleSaveName} className="w-full max-w-sm flex flex-col gap-4">
               <input 
                 type="text" 
                 value={nameInput}
                 onChange={(e) => setNameInput(e.target.value)}
                 placeholder="Digite seu nome"
                 className="w-full bg-zinc-900/50 border border-zinc-700/50 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500 transition-colors"
                 required
                 autoFocus
               />
               <button 
                 type="submit"
                 className="w-full bg-indigo-500 hover:bg-indigo-600 text-white font-semibold py-3 rounded-xl transition-colors"
               >
                 Começar
               </button>
             </form>
          </div>
        ) : (
          <div className="w-full flex flex-col items-center space-y-10">
            <header className="text-center space-y-4 pt-16">
              <h1 className="text-5xl font-extrabold tracking-tight bg-gradient-to-br from-white to-zinc-500 bg-clip-text text-transparent">
                Vocal<span className="text-indigo-500">Assist</span>
              </h1>
              <p className="text-zinc-400 text-lg">Olá, <span className="text-indigo-400 font-medium">{userName}</span>!</p>
            </header>

            {error && (
              <div className="w-full p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-start gap-3">
                <AlertCircle className="shrink-0 mt-0.5" size={20} />
                <p>{error}</p>
              </div>
            )}

            {!ready ? (
              <div className="w-full glass rounded-3xl p-8 flex flex-col items-center text-center space-y-6">
                <div className="w-16 h-16 rounded-full bg-indigo-500/20 flex items-center justify-center">
                  <Info className="text-indigo-400" size={32} />
                </div>
                <div className="space-y-2">
                  <h2 className="text-xl font-semibold text-white">Baixar Modelo de IA</h2>
                  <p className="text-zinc-400 text-sm max-w-md mx-auto">
                    Para funcionar offline com alta precisão, o app precisa baixar o modelo Whisper (aprox. 150MB) uma única vez.
                  </p>
                </div>
                
                {loading ? (
                  <div className="w-full max-w-sm space-y-3">
                    <div className="w-full bg-zinc-800 rounded-full h-2.5 overflow-hidden">
                      <div 
                        className="bg-indigo-500 h-2.5 rounded-full transition-all duration-300" 
                        style={{ width: `${progress}%` }}
                      ></div>
                    </div>
                    <p className="text-xs text-zinc-500 truncate">{progressText || 'Iniciando download...'}</p>
                  </div>
                ) : (
                  <button 
                    onClick={loadModel}
                    className="px-6 py-3 rounded-full bg-white text-zinc-950 font-semibold hover:bg-zinc-200 transition-colors shadow-[0_0_20px_rgba(255,255,255,0.1)] hover:shadow-[0_0_30px_rgba(255,255,255,0.2)]"
                  >
                    Baixar e Iniciar
                  </button>
                )}
              </div>
            ) : (
              <div className="w-full flex flex-col items-center space-y-8">
                <div className="flex items-center gap-2 text-emerald-400 bg-emerald-500/10 px-4 py-1.5 rounded-full text-sm font-medium border border-emerald-500/20">
                  <CheckCircle2 size={16} />
                  <span>Modelo Pronto</span>
                </div>

                <div className="relative group">
                  {isRecording && (
                    <div className="absolute -inset-4 bg-red-500/20 rounded-full blur-xl animate-pulse-fast pointer-events-none" />
                  )}
                  <button
                    onClick={isRecording ? stopRecording : startRecording}
                    disabled={isProcessing}
                    className={cn(
                      "relative z-10 w-24 h-24 rounded-full flex items-center justify-center transition-all duration-300 shadow-2xl disabled:opacity-50",
                      isRecording 
                        ? "bg-red-500 hover:bg-red-600 scale-110" 
                        : "bg-gradient-to-br from-indigo-500 to-purple-600 hover:scale-105 hover:shadow-indigo-500/25"
                    )}
                  >
                    {isRecording ? (
                      <Square className="text-white fill-white" size={32} />
                    ) : isProcessing ? (
                      <Loader2 className="text-white animate-spin" size={32} />
                    ) : (
                      <Mic className="text-white" size={36} />
                    )}
                  </button>
                </div>

                <div className="w-full glass rounded-3xl p-6 min-h-[200px] flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-medium text-zinc-400">Transcrição</h3>
                    {isProcessing && (
                      <span className="text-xs text-indigo-400 flex items-center gap-2">
                        <Loader2 size={12} className="animate-spin" /> Processando áudio...
                      </span>
                    )}
                  </div>
                  <div className="flex-1 mb-4">
                    {transcript ? (
                      <p className="text-zinc-100 leading-relaxed text-lg whitespace-pre-wrap">{transcript}</p>
                    ) : (
                      <p className="text-zinc-600 italic text-center mt-10">Toque no microfone e comece a falar...</p>
                    )}
                  </div>
                  
                  {transcript && (
                    <div className="flex justify-end gap-3 mt-auto pt-4 border-t border-zinc-800/50">
                      <button
                        onClick={clearTranscript}
                        className="p-2 rounded-xl bg-zinc-800/50 text-red-400 hover:bg-red-500/20 transition-colors flex items-center gap-2"
                      >
                        <Trash2 size={18} />
                        <span className="text-sm font-medium">Limpar</span>
                      </button>
                      <button
                        onClick={handleShare}
                        className="p-2 rounded-xl bg-indigo-500/20 text-indigo-400 hover:bg-indigo-500/30 transition-colors flex items-center gap-2 px-4"
                      >
                        <Share2 size={18} />
                        <span className="text-sm font-medium">Compartilhar</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
