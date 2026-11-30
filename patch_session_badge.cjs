const fs = require('fs');
const path = 'src/SettingsPage.tsx';
let content = fs.readFileSync(path, 'utf8');

const oldBadge = `<span className="text-[10px] font-extrabold text-amber-700 dark:text-amber-300 uppercase tracking-wide">
                    Super Admin
                  </span>`;
const newBadge = `<span className="text-[10px] font-extrabold text-amber-700 dark:text-amber-300 uppercase tracking-wide">
                    {session?.role || 'Super Admin'}
                  </span>`;

content = content.replace(oldBadge, newBadge);

const oldTitle = `title={isFr ? "Verrouiller la session Super Admin" : "Lock Super Admin session"}`;
const newTitle = `title={isFr ? "Verrouiller la session" : "Lock session"}`;

content = content.replace(oldTitle, newTitle);

fs.writeFileSync(path, content);
