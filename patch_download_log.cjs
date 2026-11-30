const fs = require('fs');
const path = 'src/ProjectDirectory.tsx';
let content = fs.readFileSync(path, 'utf8');

const oldCode = `      } else if (pinAction === 'download') {
        generatePDF();
      }`;

const newCode = `      } else if (pinAction === 'download') {
        generatePDF();
        try {
          await addDoc(collection(db, 'history'), {
            action: 'Téléchargement PDF',
            user: normalizedUser.nameUser,
            role: normalizedUser.role || 'Admin',
            details: 'Export du tableau complet en format PDF',
            timestamp: serverTimestamp(),
          });
        } catch (err) {
          console.error('Error logging download to history:', err);
        }
      }`;

content = content.replace(oldCode, newCode);
fs.writeFileSync(path, content);
