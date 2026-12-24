import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';

let ffmpeg: FFmpeg | null = null;

export const downloadVideoWithBumper = async (
  videoUrl: string, 
  authorName: string, 
  onProgress?: (progress: number) => void
) => {
  try {
    if (!ffmpeg) {
      ffmpeg = new FFmpeg();
      await ffmpeg.load();
    }

    onProgress?.(10); // 10% - Iniciando

    // 1. CARREGAR A FONTE PARA A MEMÓRIA DO FFMPEG (Crucial para a Web)
    // Precisas de ter este ficheiro na tua pasta public: /fonts/Arial.ttf
    try {
      const fontData = await fetchFile('/fonts/Arial.ttf');
      await ffmpeg.writeFile('arial.ttf', fontData);
    } catch (e) {
      console.warn("Fonte Arial.ttf não encontrada na pasta public/fonts/. O texto pode falhar.");
    }

    // 2. Descarregar o vídeo original para a memória
    const videoData = await fetchFile(videoUrl);
    await ffmpeg.writeFile('input.mp4', videoData);
    onProgress?.(40); // 40% - Vídeo descarregado

    // 3. Criar a vinheta (Bumper) preta com texto
    // Usamos 'arial.ttf' que foi gravado na raiz virtual do FFmpeg no passo 1
    const textCommand = `drawtext=fontfile=arial.ttf:text='BAZAR TV':fontcolor=white:fontsize=72:x=(w-text_w)/2:y=(h-text_h)/2,drawtext=fontfile=arial.ttf:text='@${authorName}':fontcolor=white:fontsize=32:x=(w-text_w)/2:y=(h-text_h)/2+100`;
    
    await ffmpeg.exec([
      '-f', 'lavfi', 
      '-i', 'color=c=black:s=1080x1920:d=2', 
      '-vf', textCommand,
      '-c:v', 'libx264',
      'bumper.mp4'
    ]);
    onProgress?.(70); // 70% - Vinheta criada

    // 4. Juntar (Concatenar) o vídeo original com a vinheta
    await ffmpeg.writeFile('list.txt', "file 'input.mp4'\nfile 'bumper.mp4'");
    
    await ffmpeg.exec([
      '-f', 'concat',
      '-safe', '0',
      '-i', 'list.txt',
      '-c', 'copy',
      'final_output.mp4'
    ]);
    onProgress?.(90); // 90% - Vídeo processado

    // 5. Ler o resultado final e forçar o download
    const data = await ffmpeg.readFile('final_output.mp4');
    
    const blob = new Blob([data as any], { type: 'video/mp4' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `BazarTV_${authorName.replace(/\s/g, '')}.mp4`;
    document.body.appendChild(a);
    a.click();
    
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
    
    onProgress?.(100); // 100% - Concluído

  } catch (error) {
    console.error("Erro ao gerar vídeo com vinheta:", error);
    throw new Error("Não foi possível processar o vídeo.");
  }
};