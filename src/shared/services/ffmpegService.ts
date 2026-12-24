// ==========================================
// ffmpegService.ts — Serviço de Download Blindado (Bazar TV Pro)
// ==========================================
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { toBlobURL, fetchFile } from '@ffmpeg/util';

let ffmpeg: FFmpeg | null = null;

interface DownloadBumperOptions {
  videoUrl: string;
  authorName: string;
  title?: string;
  onProgress?: (progress: number) => void;
}

export const downloadVideoWithBumper = async (options: DownloadBumperOptions) => {
  const { videoUrl, authorName, onProgress } = options;
  const sanitizedAuthor = authorName ? authorName.replace(/[^a-zA-Z0-9_]/g, '') : 'MembroBazar';
  const fileName = `BazarTV_${sanitizedAuthor}.mp4`;

  // Função de Download Direto Limpo e Imediato (Fallback de Segurança)
  const executeDirectDownload = async () => {
    try {
      onProgress?.(30);
      const response = await fetch(videoUrl, { mode: 'cors' });
      if (!response.ok) throw new Error('Falha ao aceder ao link do vídeo');
      
      onProgress?.(60);
      const blob = await response.blob();
      onProgress?.(85);

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 300);

      onProgress?.(100);
    } catch (err) {
      console.error("Erro crítico no download direto:", err);
      window.open(videoUrl, '_blank');
      onProgress?.(100);
    }
  };

  try {
    onProgress?.(10);

    // Tentativa controlada de carregar o FFmpeg com limite estrito de 3 segundos
    const loadPromise = (async () => {
      if (!ffmpeg) {
        ffmpeg = new FFmpeg();
        const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';
        const coreURL = await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript');
        const wasmURL = await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm');
        await ffmpeg.load({ coreURL, wasmURL });
      }
    })();

    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('Timeout FFmpeg')), 3000)
    );

    await Promise.race([loadPromise, timeoutPromise]);

    if (!ffmpeg) {
      await executeDirectDownload();
      return;
    }

    onProgress?.(40);

    // Processamento do vídeo e aplicação da vinheta estilo TikTok / Kwai
    const videoData = await fetchFile(videoUrl);
    await ffmpeg.writeFile('input.mp4', videoData);
    
    onProgress?.(60);

    const textCommand = `drawtext=text='BAZAR TV':fontcolor=white:fontsize=75:x=(w-text_w)/2:y=(h-text_h)/2-50,drawtext=text='\@${sanitizedAuthor}':fontcolor=#FF2459:fontsize=40:x=(w-text_w)/2:y=(h-text_h)/2+40`;

    await ffmpeg.exec([
      '-f', 'lavfi', 
      '-i', 'color=c=black:s=1080x1920:r=30', 
      '-t', '2',
      '-vf', textCommand,
      '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p',
      'bumper.mp4'
    ]);

    onProgress?.(80);

    await ffmpeg.writeFile('list.txt', "file 'input.mp4'\nfile 'bumper.mp4'");
    await ffmpeg.exec([
      '-f', 'concat',
      '-safe', '0',
      '-i', 'list.txt',
      '-c', 'copy',
      'final_output.mp4'
    ]);

    const data = await ffmpeg.readFile('final_output.mp4');
    const blob = new Blob([data as any], { type: 'video/mp4' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 300);
    
    onProgress?.(100);

  } catch (error) {
    console.warn("Aviso: A utilizar o modo de transferência direta otimizado...", error);
    await executeDirectDownload();
  }
};