// src/utils/pdfHelpers.ts
import { PDFDocument, rgb } from 'pdf-lib';
import { saveAs } from 'file-saver';
import { cropImageToPortrait } from './photoCrop';

/**
 * Charge une image depuis une URL en base64 pour jsPDF (convertit au format JPEG/PNG compatible
 * et rogne au format portrait 4:5 au niveau des épaules pour éviter toute déformation).
 */
export async function loadImageAsBase64(
  url: string,
  targetAspectRatio: number | null = null
): Promise<string | null> {
  if (!url || !url.trim()) return null;
  try {
    const response = await fetch(url, { method: 'GET', mode: 'cors' });
    if (!response.ok) return null;
    const blob = await response.blob();

    // Convert via Image + Canvas to ensure compatible JPEG format for jsPDF with shoulder portrait framing
    return new Promise((resolve) => {
      const objectUrl = URL.createObjectURL(blob);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          if (targetAspectRatio && targetAspectRatio > 0) {
            const dataUrl = cropImageToPortrait(img, targetAspectRatio, 800, Math.round(800 / targetAspectRatio));
            URL.revokeObjectURL(objectUrl);
            resolve(dataUrl);
            return;
          }
          const isPng = url.toLowerCase().endsWith('.png') || blob.type === 'image/png';
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width || 400;
          canvas.height = img.naturalHeight || img.height || 400;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            if (!isPng) {
              ctx.fillStyle = '#FFFFFF';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
            }
            ctx.drawImage(img, 0, 0);
            const dataUrl = isPng
              ? canvas.toDataURL('image/png')
              : canvas.toDataURL('image/jpeg', 0.92);
            URL.revokeObjectURL(objectUrl);
            resolve(dataUrl);
            return;
          }
        } catch {
          // fallback to FileReader below
        }
        URL.revokeObjectURL(objectUrl);
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      };
      img.src = objectUrl;
    });
  } catch (error) {
    console.warn('Impossible de charger l’image pour le PDF:', error);
    return null;
  }
}

/**
 * Télécharge un fichier binaire (ArrayBuffer) depuis une URL signée ou publique
 */
export async function fetchFileArrayBuffer(url: string): Promise<ArrayBuffer | null> {
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: '*/*',
      },
    });

    if (!response.ok) {
      console.warn(`Échec téléchargement fichier (${response.status}): ${url}`);
      return null;
    }

    return await response.arrayBuffer();
  } catch (error) {
    console.error('Erreur lors du téléchargement du fichier:', url, error);
    return null;
  }
}

/**
 * Détecte le type MIME ou extension du fichier
 */
export function inferFileType(filenameOrUrl: string, declaredType?: string | null): 'pdf' | 'image' | 'other' {
  const clean = filenameOrUrl.toLowerCase().split('?')[0];
  const type = (declaredType || '').toLowerCase();

  if (type.includes('pdf') || clean.endsWith('.pdf')) {
    return 'pdf';
  }

  if (
    type.includes('image') ||
    type.includes('png') ||
    type.includes('jpg') ||
    type.includes('jpeg') ||
    type.includes('webp') ||
    clean.endsWith('.png') ||
    clean.endsWith('.jpg') ||
    clean.endsWith('.jpeg') ||
    clean.endsWith('.webp')
  ) {
    return 'image';
  }

  return 'other';
}

/**
 * Dessine l'en-tête officiel /header.png sur une page pdf-lib en conservant strictement ses proportions
 * et retourne la coordonnée Y disponible sous l'en-tête.
 */
function drawProportionalHeaderOnPdfLibPage(page: any, headerImageObj: any): number {
  const { width: pw, height: ph } = page.getSize();
  const marginX = 39.685; // 14mm en points PDF (1mm = 2.83465pt)
  const topMargin = 17.0; // 6mm en points PDF
  const availW = Math.max(100, pw - marginX * 2);
  const imgRatio = headerImageObj.height / headerImageObj.width;

  let bannerW = availW;
  let bannerH = bannerW * imgRatio;

  // Limiter la hauteur maximale tout en recalculant la largeur pour garder 100% du ratio original
  const maxBannerH = ph * 0.14;
  if (bannerH > maxBannerH) {
    bannerH = maxBannerH;
    bannerW = bannerH / imgRatio;
  }

  const bannerX = (pw - bannerW) / 2;
  const bannerY = ph - topMargin - bannerH;

  page.drawImage(headerImageObj, {
    x: bannerX,
    y: bannerY,
    width: bannerW,
    height: bannerH,
  });

  // Barre bicolore officielle sous l'en-tête (65% #110195 / 35% #FC9905)
  const barHeight = 3.4; // ~1.2mm
  const barY = bannerY - 3.4 - barHeight;
  const blueW = bannerW * 0.65;

  page.drawRectangle({
    x: bannerX,
    y: barY,
    width: blueW,
    height: barHeight,
    color: rgb(17 / 255, 1 / 255, 149 / 255),
  });
  page.drawRectangle({
    x: bannerX + blueW,
    y: barY,
    width: bannerW - blueW,
    height: barHeight,
    color: rgb(252 / 255, 153 / 255, 5 / 255),
  });

  return barY - 14;
}

/**
 * Fusionne un document PDF (sous forme de Uint8Array ou ArrayBuffer) ou insère une image dans un PDFDocument existant
 */
export async function appendFileToPdfDoc(
  mainDoc: PDFDocument,
  fileBytes: ArrayBuffer,
  fileType: 'pdf' | 'image',
  headerPngBytes?: ArrayBuffer | null
): Promise<boolean> {
  try {
    let headerImageObj = null;
    if (headerPngBytes) {
      try {
        headerImageObj = await mainDoc.embedPng(headerPngBytes);
      } catch {
        // Fallback if header embedding fails
      }
    }

    if (fileType === 'pdf') {
      const externalDoc = await PDFDocument.load(fileBytes, { ignoreEncryption: true });
      const extPages = externalDoc.getPages();

      if (headerImageObj && extPages.length > 0) {
        try {
          const embeddedPages = await mainDoc.embedPages(extPages);
          embeddedPages.forEach((embeddedPage, idx) => {
            const { width: pw, height: ph } = extPages[idx].getSize();
            const newPage = mainDoc.addPage([pw, ph]);
            const maxContentTopY = drawProportionalHeaderOnPdfLibPage(newPage, headerImageObj);
            const bottomMargin = 14;
            const availH = Math.max(100, maxContentTopY - bottomMargin);
            const scale = Math.min(1, availH / ph);
            const drawW = pw * scale;
            const drawH = ph * scale;
            newPage.drawPage(embeddedPage, {
              x: (pw - drawW) / 2,
              y: bottomMargin,
              width: drawW,
              height: drawH,
            });
          });
          return true;
        } catch {
          // Fallback to copyPages if embedPages fails on a blank page
        }
      }

      const copiedPages = await mainDoc.copyPages(externalDoc, externalDoc.getPageIndices());
      copiedPages.forEach((page) => {
        if (headerImageObj) {
          drawProportionalHeaderOnPdfLibPage(page, headerImageObj);
        }
        mainDoc.addPage(page);
      });
      return true;
    } else if (fileType === 'image') {
      // Tente d'incorporer comme PNG ou JPG
      let imageObj;
      try {
        imageObj = await mainDoc.embedJpg(fileBytes);
      } catch {
        try {
          imageObj = await mainDoc.embedPng(fileBytes);
        } catch (imgErr) {
          console.warn('Format image non supporté directement par pdf-lib (doit être JPG ou PNG):', imgErr);
          return false;
        }
      }

      if (imageObj) {
        // Page A4 standard : 595.28 x 841.89 points
        const pageWidth = 595.28;
        const pageHeight = 841.89;
        const margin = 39.685; // 14mm

        const page = mainDoc.addPage([pageWidth, pageHeight]);

        let maxContentTopY = pageHeight - margin;
        if (headerImageObj) {
          maxContentTopY = drawProportionalHeaderOnPdfLibPage(page, headerImageObj);
        }

        const availableHeight = maxContentTopY - margin;
        const maxImgWidth = pageWidth - margin * 2;

        const scale = Math.min(maxImgWidth / imageObj.width, availableHeight / imageObj.height, 1);
        const imgW = imageObj.width * scale;
        const imgH = imageObj.height * scale;

        const x = (pageWidth - imgW) / 2;
        const y = margin + (availableHeight - imgH) / 2;

        page.drawImage(imageObj, {
          x,
          y,
          width: imgW,
          height: imgH,
        });
        return true;
      }
    }
  } catch (err) {
    console.error('Erreur lors de la fusion du fichier dans le PDF:', err);
  }
  return false;
}

/**
 * Déclenche le téléchargement du fichier PDF dans le navigateur
 */
export function downloadPdfBlob(pdfBytes: Uint8Array, filename: string): void {
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  saveAs(blob, filename);
}
