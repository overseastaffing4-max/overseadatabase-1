const fs = require('fs');

const path = 'src/SettingsPage.tsx';
let content = fs.readFileSync(path, 'utf8');

// Remove Firestore Live block
content = content.replace(
  /\s*{\/\* Cloud Status \*\/}[\s\S]*?animate-pulse"><\/span>\n            <\/div>/g,
  ''
);

// Remove Back to Projects Button from Sidebar
content = content.replace(
  /\s*{\/\* Back to Projects Button \*\/}[\s\S]*?Back to Projects"}\n            <\/Link>/g,
  ''
);

// Remove Back to Projects Button from Top Bar
content = content.replace(
  /\s*<Link\n\s*to="\/"\n\s*className="px-3.5 py-1.5 rounded-xl bg-white[\s\S]*?Retour aux Projets" : "Back to Projects"\}<\/span>\n\s*<\/Link>/g,
  ''
);

fs.writeFileSync(path, content);
