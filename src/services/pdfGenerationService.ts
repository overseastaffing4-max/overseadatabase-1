// src/services/pdfGenerationService.ts
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PDFDocument } from 'pdf-lib';
import { UserInformation, UserDocument, UserProject } from '../types/userInformation';
import { PdfSectionOptions, PdfGenerationSettings, DocumentMergeStatus } from '../types/pdf';
import { userDocumentService } from './userDocumentService';
import { appendFileToPdfDoc, downloadPdfBlob, fetchFileArrayBuffer, inferFileType, loadImageAsBase64 } from '../utils/pdfHelpers';

const PRIMARY_COLOR: [number, number, number] = [17, 1, 149]; // #110195 (Deep Blue)
const ACCENT_COLOR: [number, number, number] = [252, 153, 5]; // #FC9905 (Orange)
const DARK_GRAY: [number, number, number] = [51, 65, 85];
const LIGHT_BG: [number, number, number] = [248, 250, 252];
const HEADER_BANNER_URL = '/header.png';

export const pdfGenerationService = {
  /**
   * Génère le rapport PDF complet avec l'en-tête officiel, les sections sélectionnées et fusionne les documents associés
   */
  async generateEmployeeDossier(
    user: UserInformation,
    sections: PdfSectionOptions,
    settings: PdfGenerationSettings,
    documentsList: UserDocument[] = [],
    projectsList: UserProject[] = [],
    onProgress?: (status: DocumentMergeStatus) => void
  ): Promise<void> {
    onProgress?.({
      stage: 'generating_report',
      total: documentsList.length,
      processed: 0,
    });

    // Précharger l'image d'en-tête officielle Oversea Staffing Solutions
    let headerBase64: string | null = null;
    let headerArrayBuffer: ArrayBuffer | null = null;
    try {
      [headerBase64, headerArrayBuffer] = await Promise.all([
        loadImageAsBase64(HEADER_BANNER_URL),
        fetchFileArrayBuffer(HEADER_BANNER_URL),
      ]);
    } catch {
      // fallback gracieux si offline
    }

    // Précharger les photos d'employé sélectionnées (Photo 1 et/ou Photo 2)
    let primaryPhotoBase64: string | null = null;
    let secondaryPhotoBase64: string | null = null;

    const primaryUrl = settings.includePrimaryPhoto ? (settings.primaryPhotoUrl || user.photo_url) : null;
    const secondaryUrl = settings.includeSecondaryPhoto ? (settings.secondaryPhotoUrl || user.photo_2_url) : null;

    if (primaryUrl) {
      try {
        primaryPhotoBase64 = await loadImageAsBase64(primaryUrl, 0.8);
      } catch (err) {
        console.warn('Erreur chargement Photo 1 pour PDF:', err);
      }
    }

    if (secondaryUrl) {
      try {
        secondaryPhotoBase64 = await loadImageAsBase64(secondaryUrl, 0.8);
      } catch (err) {
        console.warn('Erreur chargement Photo 2 pour PDF:', err);
      }
    }

    // 1. Initialiser le document jsPDF pour générer le rapport structuré
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    let currentY = 10;

    // Calcul du ratio exact de /header.png (naturel: 806x109) pour éviter toute déformation
    let headerAspectRatio = 109 / 806;
    if (headerBase64) {
      try {
        const imgProps = doc.getImageProperties(headerBase64);
        if (imgProps && imgProps.width > 0 && imgProps.height > 0) {
          headerAspectRatio = imgProps.height / imgProps.width;
        }
      } catch {
        // Conserver le ratio naturel 109 / 806
      }
    }

    // Dessine la bannière /header.png avec ses proportions exactes + barre bicolore officielle
    const drawOfficialHeaderBanner = (): number => {
      const marginX = 14;
      const topY = 6;
      const bannerWidth = pageWidth - marginX * 2;
      const bannerHeight = bannerWidth * headerAspectRatio;

      if (headerBase64) {
        try {
          doc.addImage(headerBase64, 'PNG', marginX, topY, bannerWidth, bannerHeight);
          const barY = topY + bannerHeight + 1.2;
          const blueWidth = bannerWidth * 0.65;
          doc.setFillColor(...PRIMARY_COLOR);
          doc.rect(marginX, barY, blueWidth, 1.2, 'F');
          doc.setFillColor(...ACCENT_COLOR);
          doc.rect(marginX + blueWidth, barY, bannerWidth - blueWidth, 1.2, 'F');
          return barY + 1.2;
        } catch {
          // Fallback typographique ci-dessous
        }
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(15);
      doc.setTextColor(...PRIMARY_COLOR);
      doc.text('OVERSEA STAFFING SOLUTIONS', marginX, 15);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(120, 120, 120);
      doc.text('Dossier Individuel RH & Carrière', marginX, 20);

      const barY = 23;
      const blueWidth = bannerWidth * 0.65;
      doc.setFillColor(...PRIMARY_COLOR);
      doc.rect(marginX, barY, blueWidth, 1.2, 'F');
      doc.setFillColor(...ACCENT_COLOR);
      doc.rect(marginX + blueWidth, barY, bannerWidth - blueWidth, 1.2, 'F');
      return barY + 1.2;
    };

    const isEn = settings.language === 'EN';

    // Helper d'en-tête de page pour la page 1 (Grand bandeau officiel)
    const drawFirstPageHeader = () => {
      const bannerBottom = drawOfficialHeaderBanner();

      // Titre du document & Métadonnées
      currentY = bannerBottom + 6;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(15);
      doc.setTextColor(...PRIMARY_COLOR);
      doc.text(isEn ? 'EMPLOYEE INFORMATION RECORD' : 'DOSSIER DE L’EMPLOYÉ (FICHE COMPLÈTE)', 14, currentY + 1);

      // Date de génération & Matricule à droite
      const nowFormatted = new Date().toLocaleDateString(isEn ? 'en-US' : 'fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 100, 100);
      doc.text(`${isEn ? 'Generation Date' : 'Date de génération'} : ${nowFormatted}`, pageWidth - 14, currentY - 1, { align: 'right' });
      doc.text(`${isEn ? 'Employee ID' : 'Matricule'} : ${user.id ? user.id.slice(0, 8).toUpperCase() : 'N/A'}`, pageWidth - 14, currentY + 3.5, { align: 'right' });

      currentY += 10;
    };

    // Helper d'en-tête de page pour les pages suivantes (toujours avec /header.png aux proportions exactes)
    const drawSubsequentPageHeader = () => {
      drawOfficialHeaderBanner();
    };

    // Helper de titre de section
    const drawSectionHeader = (title: string, subtitle?: string) => {
      if (currentY > pageHeight - 35) {
        doc.addPage();
        drawSubsequentPageHeader();
        currentY = 40;
      }

      doc.setFillColor(...PRIMARY_COLOR);
      doc.roundedRect(14, currentY, 3, 6.5, 0.5, 0.5, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...PRIMARY_COLOR);
      doc.text(title.toUpperCase(), 19, currentY + 5);

      if (subtitle) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8);
        doc.setTextColor(140, 140, 140);
        doc.text(`— ${subtitle}`, 20 + doc.getTextWidth(title.toUpperCase()) + 2, currentY + 5);
      }

      currentY += 9;
    };

    // Dessin initial de l'en-tête complet
    drawFirstPageHeader();

    // === BANNER PROFIL AGENT (AVEC PHOTO 1 ET/OU PHOTO 2 SI INCLUSES) ===
    const hasPhoto1 = Boolean(primaryPhotoBase64);
    const hasPhoto2 = Boolean(secondaryPhotoBase64);
    const hasAnyPhoto = hasPhoto1 || hasPhoto2;

    const bannerHeight = hasAnyPhoto ? 30 : 24;

    doc.setFillColor(...LIGHT_BG);
    doc.roundedRect(14, currentY, pageWidth - 28, bannerHeight, 2, 2, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, currentY, pageWidth - 28, bannerHeight, 2, 2, 'S');

    // Rendu des photos sur le côté droit de la bannière
    let textAvailableWidth = pageWidth - 28 - 8;

    if (hasPhoto1 && hasPhoto2) {
      // Deux photos côte à côte
      const photoW = 18;
      const photoH = 22.5;
      const p2X = pageWidth - 14 - photoW - 3;
      const p1X = p2X - photoW - 3;
      const photoY = currentY + 3.5;

      // Photo 1
      try {
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(p1X - 0.5, photoY - 0.5, photoW + 1, photoH + 1, 1, 1, 'F');
        doc.setDrawColor(...PRIMARY_COLOR);
        doc.setLineWidth(0.3);
        doc.roundedRect(p1X - 0.5, photoY - 0.5, photoW + 1, photoH + 1, 1, 1, 'S');
        doc.addImage(primaryPhotoBase64!, 'JPEG', p1X, photoY, photoW, photoH);
      } catch (err) {
        console.warn('Erreur insertion photo 1 dans PDF:', err);
      }

      // Photo 2
      try {
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(p2X - 0.5, photoY - 0.5, photoW + 1, photoH + 1, 1, 1, 'F');
        doc.setDrawColor(...ACCENT_COLOR);
        doc.setLineWidth(0.3);
        doc.roundedRect(p2X - 0.5, photoY - 0.5, photoW + 1, photoH + 1, 1, 1, 'S');
        doc.addImage(secondaryPhotoBase64!, 'JPEG', p2X, photoY, photoW, photoH);
      } catch (err) {
        console.warn('Erreur insertion photo 2 dans PDF:', err);
      }

      textAvailableWidth = p1X - 18;
    } else if (hasPhoto1 || hasPhoto2) {
      // Une seule photo (portrait 4:5 au niveau des épaules)
      const photoW = 20;
      const photoH = 25;
      const pX = pageWidth - 14 - photoW - 4;
      const photoY = currentY + 2.5;
      const activePhoto = primaryPhotoBase64 || secondaryPhotoBase64;
      const strokeColor = hasPhoto1 ? PRIMARY_COLOR : ACCENT_COLOR;

      try {
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(pX - 0.5, photoY - 0.5, photoW + 1, photoH + 1, 1, 1, 'F');
        doc.setDrawColor(...strokeColor);
        doc.setLineWidth(0.3);
        doc.roundedRect(pX - 0.5, photoY - 0.5, photoW + 1, photoH + 1, 1, 1, 'S');
        doc.addImage(activePhoto!, 'JPEG', pX, photoY, photoW, photoH);
      } catch (err) {
        console.warn('Erreur insertion photo dans PDF:', err);
      }

      textAvailableWidth = pX - 18;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...PRIMARY_COLOR);
    const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'Agent non renseigné';
    doc.text(fullName, 18, currentY + 7);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...DARK_GRAY);
    const roleText = (user.role || 'staff').toUpperCase();
    const statusText = (user.status || 'active').toUpperCase();
    const countryText = user.country || 'N/A';
    doc.text(`${isEn ? 'Role' : 'Rôle'} : ${roleText}  |  ${isEn ? 'Status' : 'Statut'} : ${statusText}  |  ${isEn ? 'Country' : 'Pays'} : ${countryText}`, 18, currentY + 13);

    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    doc.text(`Email : ${user.email || 'N/A'}  |  ${isEn ? 'Phone' : 'Tél'} : ${user.phone_primary || 'N/A'}`, 18, currentY + 19);

    currentY += bannerHeight + 6;

    // 1. PERSONAL INFORMATION
    if (sections.personalInfo) {
      drawSectionHeader(
        isEn ? 'Personal Information' : 'Informations Personnelles',
        isEn ? 'Contact Details & Civil Status' : 'Coordonnées & État Civil'
      );

      const personalData = isEn ? [
        ['Full Name', `${user.first_name || 'N/A'} ${user.last_name || 'N/A'}`],
        ['Preferred Name', user.preferred_name || 'N/A'],
        ['Email Address', user.email || 'N/A'],
        ['Primary Phone', user.phone_primary || 'N/A'],
        ['Secondary Phone', user.phone_secondary || 'N/A'],
        ['Date of Birth', user.date_of_birth || 'N/A'],
        ['Gender', user.gender || 'N/A'],
        ['National ID / Document', user.national_id || 'N/A'],
        ['Marital Status', user.marital_status || 'N/A'],
        ['Religion', user.religion || 'N/A'],
        ['Address', `${user.address_1 || ''} ${user.address_2 || ''}`.trim() || 'N/A'],
        ['City & Country', `${user.city || ''}${user.country ? `, ${user.country}` : ''}` || 'N/A'],
        ['Hire Date / Joined', user.joined_company_date || user.date_joined_company || 'N/A'],
      ] : [
        ['Prénom & Nom', `${user.first_name || 'N/A'} ${user.last_name || 'N/A'}`],
        ['Nom d’usage (Preferred)', user.preferred_name || 'N/A'],
        ['Email', user.email || 'N/A'],
        ['Téléphone Principal', user.phone_primary || 'N/A'],
        ['Téléphone Secondaire', user.phone_secondary || 'N/A'],
        ['Date de Naissance', user.date_of_birth || 'N/A'],
        ['Genre', user.gender || 'N/A'],
        ['National ID / Pièce', user.national_id || 'N/A'],
        ['État civil (Marital Status)', user.marital_status || 'N/A'],
        ['Religion', user.religion || 'N/A'],
        ['Adresse', `${user.address_1 || ''} ${user.address_2 || ''}`.trim() || 'N/A'],
        ['Ville & Pays', `${user.city || ''}${user.country ? `, ${user.country}` : ''}` || 'N/A'],
        ['Date d’embauche / Intégration', user.joined_company_date || user.date_joined_company || 'N/A'],
      ];

      if (user.personal_information) {
        personalData.push([isEn ? 'Personal Statement / Notes' : 'Personal Statement / Remarques', user.personal_information]);
      }

      autoTable(doc, {
        startY: currentY,
        head: [[isEn ? 'Field' : 'Champ', isEn ? 'Value' : 'Valeur renseignée']],
        body: personalData,
        theme: 'striped',
        margin: { top: 40, left: 14, right: 14, bottom: 15 },
        didDrawPage: (data) => {
          if (data.pageNumber > 1) drawSubsequentPageHeader();
        },
        headStyles: {
          fillColor: PRIMARY_COLOR,
          textColor: [255, 255, 255],
          fontSize: 8.5,
          fontStyle: 'bold',
        },
        bodyStyles: {
          fontSize: 8,
          textColor: DARK_GRAY,
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        columnStyles: {
          0: { cellWidth: 55, fontStyle: 'bold' },
          1: { cellWidth: 'auto' },
        },
      });

      // @ts-expect-error - jspdf-autotable extension
      currentY = doc.lastAutoTable.finalY + 8;
    }

    // 2. MEDICAL INFORMATION
    if (sections.medicalInfo) {
      drawSectionHeader(
        isEn ? 'Medical Information' : 'Informations Médicales',
        isEn ? 'Confidential Health Profile' : 'Dossier confidentiel santé'
      );

      const medData = isEn ? [
        ['Blood Type', user.blood_type || 'Not specified'],
        ['Known Allergies', user.allergies || 'No allergies reported'],
        ['Chronic Illnesses', user.chronic_illness || 'None'],
        ['Smell Intolerances', user.smell_intolerance || 'None'],
        ['Under Medication', user.under_medication || user.medications || 'No'],
        ['Specific Conditions', user.medical_conditions || 'None'],
        ['Emergency Medical Contact', `${user.emergency_medical_contact_name || ''} (${user.emergency_medical_contact_relation || ''}) - ${user.emergency_medical_contact_phone || ''}`.trim() || 'N/A'],
        ['Medical Notes', user.medical_notes || 'N/A'],
      ] : [
        ['Groupe Sanguin', user.blood_type || 'Non spécifié'],
        ['Allergies Connues', user.allergies || 'Aucune allergie signalée'],
        ['Maladies chroniques', user.chronic_illness || 'Aucune'],
        ['Intolérances aux odeurs', user.smell_intolerance || 'Aucune'],
        ['Sous Médication', user.under_medication || user.medications || 'Non'],
        ['Conditions Particulières', user.medical_conditions || 'Aucune'],
        ['Contact Médical d’Urgence', `${user.emergency_medical_contact_name || ''} (${user.emergency_medical_contact_relation || ''}) - ${user.emergency_medical_contact_phone || ''}`.trim() || 'N/A'],
        ['Notes Médicales', user.medical_notes || 'N/A'],
      ];

      autoTable(doc, {
        startY: currentY,
        head: [[isEn ? 'Medical Category' : 'Catégorie Médicale', isEn ? 'Details' : 'Détails']],
        body: medData,
        theme: 'striped',
        margin: { top: 40, left: 14, right: 14, bottom: 15 },
        didDrawPage: (data) => {
          if (data.pageNumber > 1) drawSubsequentPageHeader();
        },
        headStyles: { fillColor: PRIMARY_COLOR, textColor: [255, 255, 255], fontSize: 8.5 },
        bodyStyles: { fontSize: 8, textColor: DARK_GRAY },
        columnStyles: { 0: { cellWidth: 55, fontStyle: 'bold' } },
      });

      // @ts-expect-error - jspdf-autotable extension
      currentY = doc.lastAutoTable.finalY + 8;
    }

    // 3. EMERGENCY CONTACT
    if (sections.emergencyContact) {
      drawSectionHeader(
        isEn ? 'Emergency Contacts' : 'Contact d’Urgence',
        isEn ? 'Priority emergency contacts' : 'Personne à prévenir en priorité'
      );

      const emergencyData = isEn ? [
        ['Primary Contact Name', user.emergency_contact_name || 'N/A'],
        ['Primary Relationship', user.emergency_contact_relationship || 'N/A'],
        ['Primary Phone', user.emergency_contact_phone || 'N/A'],
        ...(user.emergency_contact_2_name ? [
          ['Secondary Contact Name', user.emergency_contact_2_name],
          ['Secondary Relationship', user.emergency_contact_2_relationship || 'N/A'],
          ['Secondary Phone', user.emergency_contact_2_phone || 'N/A'],
        ] : []),
      ] : [
        ['Nom du contact (Principal)', user.emergency_contact_name || 'N/A'],
        ['Lien / Relation (Principal)', user.emergency_contact_relationship || 'N/A'],
        ['Téléphone d’urgence (Principal)', user.emergency_contact_phone || 'N/A'],
        ...(user.emergency_contact_2_name ? [
          ['Nom du contact (Secondaire)', user.emergency_contact_2_name],
          ['Lien / Relation (Secondaire)', user.emergency_contact_2_relationship || 'N/A'],
          ['Téléphone d’urgence (Secondaire)', user.emergency_contact_2_phone || 'N/A'],
        ] : []),
      ];

      autoTable(doc, {
        startY: currentY,
        head: [[isEn ? 'Contact Information' : 'Information Contact', isEn ? 'Coordinates' : 'Coordonnées']],
        body: emergencyData,
        theme: 'striped',
        margin: { top: 40, left: 14, right: 14, bottom: 15 },
        didDrawPage: (data) => {
          if (data.pageNumber > 1) drawSubsequentPageHeader();
        },
        headStyles: { fillColor: PRIMARY_COLOR, textColor: [255, 255, 255], fontSize: 8.5 },
        bodyStyles: { fontSize: 8, textColor: DARK_GRAY },
        columnStyles: { 0: { cellWidth: 55, fontStyle: 'bold' } },
      });

      // @ts-expect-error - jspdf-autotable extension
      currentY = doc.lastAutoTable.finalY + 8;
    }

    // 4. REFERENCES
    if (sections.references) {
      drawSectionHeader(
        isEn ? 'Professional & Personal References' : 'Références Professionnelles & Personnelles',
        isEn ? 'Recommendations & Endorsements' : 'Recommandations'
      );

      const refData = isEn ? [
        ['Personal Reference - Name', user.personal_reference_name || 'N/A'],
        ['Personal Reference - Contact', user.personal_reference_phone || 'N/A'],
        ['Work Reference - Name', user.work_reference_name || 'N/A'],
        ['Work Reference - Contact', user.work_reference_phone || 'N/A'],
      ] : [
        ['Référence Personnelle - Nom', user.personal_reference_name || 'N/A'],
        ['Référence Personnelle - Contact', user.personal_reference_phone || 'N/A'],
        ['Référence Professionnelle - Nom', user.work_reference_name || 'N/A'],
        ['Référence Professionnelle - Contact', user.work_reference_phone || 'N/A'],
      ];

      autoTable(doc, {
        startY: currentY,
        head: [[isEn ? 'Reference Type' : 'Type de Référence', isEn ? 'Details' : 'Détails']],
        body: refData,
        theme: 'striped',
        margin: { top: 40, left: 14, right: 14, bottom: 15 },
        didDrawPage: (data) => {
          if (data.pageNumber > 1) drawSubsequentPageHeader();
        },
        headStyles: { fillColor: PRIMARY_COLOR, textColor: [255, 255, 255], fontSize: 8.5 },
        bodyStyles: { fontSize: 8, textColor: DARK_GRAY },
        columnStyles: { 0: { cellWidth: 60, fontStyle: 'bold' } },
      });

      // @ts-expect-error - jspdf-autotable extension
      currentY = doc.lastAutoTable.finalY + 8;
    }

    // 5. EDUCATION
    if (sections.education) {
      drawSectionHeader(
        isEn ? 'Education & Training' : 'Formation & Éducation',
        isEn ? 'Degrees and academic background' : 'Diplômes et parcours académique'
      );

      const eduData = isEn ? [
        ['Field of Study', user.education_field || 'N/A'],
        ['Graduated', user.education_graduated ? 'Yes' : 'No'],
        ['Academic Training', Array.isArray(user.academic_training) ? user.academic_training.join(', ') : user.academic_training || 'N/A'],
        ['Additional Details', user.education_details || 'N/A'],
      ] : [
        ['Domaine / Filière', user.education_field || 'N/A'],
        ['Diplômé / Graduated', user.education_graduated ? 'Oui' : 'Non'],
        ['Formation Académique', Array.isArray(user.academic_training) ? user.academic_training.join(', ') : user.academic_training || 'N/A'],
        ['Détails supplémentaires', user.education_details || 'N/A'],
      ];

      autoTable(doc, {
        startY: currentY,
        head: [[isEn ? 'Academic Element' : 'Élément académique', isEn ? 'Description' : 'Description']],
        body: eduData,
        theme: 'striped',
        margin: { top: 40, left: 14, right: 14, bottom: 15 },
        didDrawPage: (data) => {
          if (data.pageNumber > 1) drawSubsequentPageHeader();
        },
        headStyles: { fillColor: PRIMARY_COLOR, textColor: [255, 255, 255], fontSize: 8.5 },
        bodyStyles: { fontSize: 8, textColor: DARK_GRAY },
        columnStyles: { 0: { cellWidth: 55, fontStyle: 'bold' } },
      });

      // @ts-expect-error - jspdf-autotable extension
      currentY = doc.lastAutoTable.finalY + 8;
    }

    // 6. EXPERIENCE & SKILLS
    if (sections.experienceSkills) {
      drawSectionHeader(
        isEn ? 'Experience & Skills' : 'Expérience & Compétences',
        isEn ? 'Core competencies and skillset' : 'Savoir-faire et compétences'
      );

      const expData = isEn ? [
        ['Spoken Languages', user.spoken_languages || user.languages || 'N/A'],
        ['English Level', Array.isArray(user.english_level) ? user.english_level.join(', ') : user.english_level || 'N/A'],
        ['Computer Proficiency', Array.isArray(user.computer_level) ? user.computer_level.join(', ') : user.computer_level || 'N/A'],
        ['Customer Service Experience', user.has_customer_service_experience ? 'Yes' : 'No'],
        ['Additional Details', user.additional_details || 'N/A'],
      ] : [
        ['Langues parlées', user.spoken_languages || user.languages || 'N/A'],
        ['Niveau d’anglais', Array.isArray(user.english_level) ? user.english_level.join(', ') : user.english_level || 'N/A'],
        ['Compétences informatiques', Array.isArray(user.computer_level) ? user.computer_level.join(', ') : user.computer_level || 'N/A'],
        ['Expérience Service Client', user.has_customer_service_experience ? 'Oui' : 'Non'],
        ['Détails supplémentaires', user.additional_details || 'N/A'],
      ];

      autoTable(doc, {
        startY: currentY,
        head: [[isEn ? 'Skill / Competency' : 'Critère', isEn ? 'Details' : 'Détails']],
        body: expData,
        theme: 'striped',
        margin: { top: 40, left: 14, right: 14, bottom: 15 },
        didDrawPage: (data) => {
          if (data.pageNumber > 1) drawSubsequentPageHeader();
        },
        headStyles: { fillColor: PRIMARY_COLOR, textColor: [255, 255, 255], fontSize: 8.5 },
        bodyStyles: { fontSize: 8, textColor: DARK_GRAY },
        columnStyles: { 0: { cellWidth: 55, fontStyle: 'bold' } },
      });

      // @ts-expect-error - jspdf-autotable extension
      currentY = doc.lastAutoTable.finalY + 8;
    }

    // 7. PROJECTS
    if (sections.projects) {
      drawSectionHeader(
        isEn ? 'Projects & Assigned Missions' : 'Projets & Missions Assignées',
        isEn ? `${projectsList.length} recorded project(s)` : `${projectsList.length} projet(s) enregistré(s)`
      );

      if (projectsList.length === 0) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8.5);
        doc.setTextColor(120, 120, 120);
        doc.text(isEn ? 'No projects currently assigned to this agent.' : 'Aucun projet actuellement assigné à cet agent.', 14, currentY + 4);
        currentY += 12;
      } else {
        const projBody = projectsList.map((p) => [
          p.project_name || 'N/A',
          p.company_name || 'N/A',
          p.role_on_project || p.user_name_on_project || 'Agent',
          p.start_date || 'N/A',
          (p.status || 'active').toUpperCase(),
          p.hourly_rate ? `$${p.hourly_rate}/h` : 'N/A',
        ]);

        autoTable(doc, {
          startY: currentY,
          head: [[isEn ? 'Project' : 'Projet', isEn ? 'Company' : 'Compagnie', isEn ? 'Role' : 'Rôle', isEn ? 'Start' : 'Début', isEn ? 'Status' : 'Statut', isEn ? 'Rate' : 'Taux']],
          body: projBody,
          theme: 'striped',
          margin: { top: 40, left: 14, right: 14, bottom: 15 },
          didDrawPage: (data) => {
            if (data.pageNumber > 1) drawSubsequentPageHeader();
          },
          headStyles: { fillColor: PRIMARY_COLOR, textColor: [255, 255, 255], fontSize: 8 },
          bodyStyles: { fontSize: 7.5, textColor: DARK_GRAY },
          columnStyles: {
            4: { fontStyle: 'bold', textColor: PRIMARY_COLOR },
          },
        });

        // @ts-expect-error - jspdf-autotable extension
        currentY = doc.lastAutoTable.finalY + 8;
      }
    }

    // 8. DOCUMENTS TABLE (LISTING SUMMARY)
    if (sections.documents) {
      drawSectionHeader(
        isEn ? 'Registered Documents & Files' : 'Pièces & Documents Enregistrés',
        isEn ? `${documentsList.length} document(s) listed` : `${documentsList.length} document(s) répertorié(s)`
      );

      if (documentsList.length === 0) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8.5);
        doc.setTextColor(120, 120, 120);
        doc.text(isEn ? 'No digitized documents attached to this record.' : 'Aucun document numérisé n’est rattaché à ce dossier.', 14, currentY + 4);
        currentY += 12;
      } else {
        const docBody = documentsList.map((d) => [
          d.document_name || 'Document',
          d.document_type || 'Général',
          d.issue_date || 'N/A',
          d.expiry_date || 'N/A',
          settings.includeAttachedFiles ? (isEn ? 'Merged in appendix' : 'Fusionné en annexe') : (isEn ? 'Referenced' : 'Référencé'),
        ]);

        autoTable(doc, {
          startY: currentY,
          head: [[isEn ? 'Document Name' : 'Nom du Document', isEn ? 'Category' : 'Catégorie', isEn ? 'Issued Date' : 'Délivré le', isEn ? 'Expires' : 'Expire le', isEn ? 'Appendix Status' : 'Statut Annexe']],
          body: docBody,
          theme: 'striped',
          margin: { top: 40, left: 14, right: 14, bottom: 15 },
          didDrawPage: (data) => {
            if (data.pageNumber > 1) drawSubsequentPageHeader();
          },
          headStyles: { fillColor: PRIMARY_COLOR, textColor: [255, 255, 255], fontSize: 8 },
          bodyStyles: { fontSize: 7.5, textColor: DARK_GRAY },
          columnStyles: {
            4: { fontStyle: 'italic', textColor: ACCENT_COLOR },
          },
        });

        // @ts-expect-error - jspdf-autotable extension
        currentY = doc.lastAutoTable.finalY + 8;
      }
    }

    // 9. INTERNAL NOTES
    if (sections.internalNotes) {
      drawSectionHeader(
        isEn ? 'Internal Notes & HR Observations' : 'Notes Internes & Observations RH',
        isEn ? 'Confidential Administration' : 'Confidentiel Administration'
      );

      const notesContent = user.notes || (isEn ? 'No internal notes recorded for this employee.' : 'Aucune note interne enregistrée pour cet agent.');

      doc.setFillColor(254, 252, 232); // Jaune très clair
      doc.roundedRect(14, currentY, pageWidth - 28, 20, 2, 2, 'F');
      doc.setDrawColor(254, 240, 138);
      doc.roundedRect(14, currentY, pageWidth - 28, 20, 2, 2, 'S');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(113, 63, 18);

      const splitNotes = doc.splitTextToSize(notesContent, pageWidth - 36);
      doc.text(splitNotes, 18, currentY + 6);

      currentY += 28;
    }

    // Numérotation des pages du rapport de base
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(150, 150, 150);
      doc.text(
        isEn
          ? `Oversea Staffing Solutions HR Record — Page ${i} of ${totalPages}`
          : `Dossier RH Oversea Staffing Solutions — Page ${i} sur ${totalPages}`,
        pageWidth / 2,
        pageHeight - 7,
        {
          align: 'center',
        }
      );
    }

    // Convertir jsPDF en Uint8Array pour chargement dans pdf-lib
    const reportPdfBytes = doc.output('arraybuffer');

    // 2. Fusion des documents joints avec PDF-Lib
    const finalPdfDoc = await PDFDocument.load(reportPdfBytes);

    if (sections.documents && settings.includeAttachedFiles && documentsList.length > 0) {
      onProgress?.({
        stage: 'merging',
        total: documentsList.length,
        processed: 0,
      });

      let processedCount = 0;

      for (const docItem of documentsList) {
        processedCount++;
        onProgress?.({
          stage: 'merging',
          total: documentsList.length,
          processed: processedCount,
          currentDocumentName: docItem.document_name,
        });

        try {
          const filePath = docItem.file_url || (docItem as any).document_url;
          if (!filePath) continue;

          // Résolution de l'URL signée ou publique
          const resolvedUrl = await userDocumentService.getDownloadUrl(filePath);
          if (!resolvedUrl) continue;

          const fileBytes = await fetchFileArrayBuffer(resolvedUrl);
          if (!fileBytes) continue;

          const fileType = inferFileType(docItem.document_name || filePath, docItem.file_type);

          if (fileType === 'pdf' || fileType === 'image') {
            await appendFileToPdfDoc(finalPdfDoc, fileBytes, fileType, headerArrayBuffer);
          }
        } catch (err) {
          console.warn(`Erreur fusion document ${docItem.document_name}:`, err);
        }
      }
    }

    // 3. Sauvegarder et télécharger le PDF final
    onProgress?.({
      stage: 'completed',
      total: documentsList.length,
      processed: documentsList.length,
    });

    const finalBytes = await finalPdfDoc.save();
    const cleanUserName = `${user.first_name || 'Agent'}_${user.last_name || ''}`.replace(/[^a-zA-Z0-9]/g, '_');
    const fileName = `${isEn ? 'Employee_Record_OSS' : 'Dossier_OSS'}_${cleanUserName}_${new Date().toISOString().split('T')[0]}.pdf`;

    downloadPdfBlob(finalBytes, fileName);
  },
};
