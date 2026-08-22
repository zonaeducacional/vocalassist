# Whisper PWA Prototype

## Project Goal
Um protótipo de aplicativo Progressive Web App (PWA) de transcrição de áudio 100% offline. Ele utiliza modelos de Inteligência Artificial (Whisper-tiny) rodando diretamente no navegador do dispositivo, sem depender de chamadas à API, garantindo privacidade total.

## Tech Stack
- **Frontend:** React, Vite
- **Styling:** TailwindCSS v3 (Glassmorphism, Dark Mode)
- **Icons:** Lucide React
- **AI Processing:** `@huggingface/transformers` via Web Worker (WASM/WebGPU)
- **Offline & Installability:** `vite-plugin-pwa` (Workbox)

## Setup / Run Instructions

1. **Instalar Dependências:**
   ```bash
   npm install
   ```

2. **Rodar em Desenvolvimento:**
   ```bash
   npm run dev
   ```

3. **Gerar Versão de Produção (PWA real):**
   ```bash
   npm run build
   ```
   > O modelo Whisper de ~50MB será cacheado automaticamente pelo PWA na versão de produção para funcionar completamente sem internet.

## Deployment URL
O projeto está publicado em: [https://app-vocalassist.surge.sh](https://app-vocalassist.surge.sh)

## Changelog / History
- **v0.1.0 (2026-08-22):** Inicialização do projeto, setup do Vite, criação do Web Worker para o Transformers.js, design de interface e suporte básico PWA.
