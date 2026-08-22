import { pipeline, env } from '@huggingface/transformers';

// Configurações para rodar no navegador otimizado
env.allowLocalModels = false;

class PipelineSingleton {
    static task = 'automatic-speech-recognition';
    static model = 'Xenova/whisper-base';
    static instance = null;

    static async getInstance(progress_callback = null) {
        if (this.instance === null) {
            this.instance = pipeline(this.task, this.model, {
                progress_callback,
                dtype: {
                    encoder_model: 'fp32', 
                    decoder_model_merged: 'q4', 
                }
            });
        }
        return this.instance;
    }
}

self.addEventListener('message', async (event) => {
    const message = event.data;

    if (message.type === 'load') {
        try {
            await PipelineSingleton.getInstance((data) => {
                self.postMessage({ type: 'progress', data });
            });
            self.postMessage({ type: 'ready' });
        } catch (error) {
            self.postMessage({ type: 'error', data: error.message });
        }
    }

    if (message.type === 'process') {
        try {
            const transcriber = await PipelineSingleton.getInstance();
            
            const output = await transcriber(message.audio, {
                chunk_length_s: 30,
                stride_length_s: 5,
                language: 'portuguese',
                task: 'transcribe',
            });
            
            self.postMessage({
                type: 'result',
                text: output.text
            });
        } catch (error) {
            self.postMessage({ type: 'error', data: error.message });
        }
    }
});
