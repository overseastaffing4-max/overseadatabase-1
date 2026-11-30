const fs = require('fs');
const path = 'src/components/settings/SettingsHistoryTab.tsx';
let content = fs.readFileSync(path, 'utf8');

// Import getSuperAdminSession and deleteDoc, doc
content = content.replace(
  /import \{ collection, getDocs, query, orderBy, limit, where \} from 'firebase\/firestore';/,
  `import { collection, getDocs, query, orderBy, limit, where, deleteDoc, doc } from 'firebase/firestore';\nimport { getSuperAdminSession } from '../../ProtectedRoute';`
);

// Add Trash2 to imports if not there (it is there)

// Insert session inside the component
content = content.replace(
  /export default function SettingsHistoryTab\(\) \{/,
  `export default function SettingsHistoryTab() {\n  const session = getSuperAdminSession();\n  const [isClearing, setIsClearing] = useState(false);`
);

// Add clearHistory function
const clearHistoryFn = `
  const clearHistory = async () => {
    if (!window.confirm(isFr ? "Êtes-vous sûr de vouloir supprimer tout l'historique ?" : "Are you sure you want to clear all history?")) return;
    setIsClearing(true);
    try {
      const q = query(collection(db, 'history'));
      const snap = await getDocs(q);
      const deletePromises = snap.docs.map(document => deleteDoc(doc(db, 'history', document.id)));
      await Promise.all(deletePromises);
      setHistoryData([]);
    } catch (err) {
      console.error('Failed to clear history', err);
    } finally {
      setIsClearing(false);
    }
  };
`;
content = content.replace(
  /const handleRefresh = async \(\) => \{/,
  `${clearHistoryFn}\n  const handleRefresh = async () => {`
);

// Find the header controls to add the button
// Looks like there's a button for Refresh. Let's find it.
const refreshButtonRegex = /<button\s+onClick=\{handleRefresh\}[\s\S]*?Actualiser l'historique[\s\S]*?<\/button>/;
const match = content.match(refreshButtonRegex);
if (match) {
  const newButtons = `${match[0]}
          {(session?.role === 'Super Admin' || session?.role === 'Supreme Admin') && (
            <button
              onClick={clearHistory}
              disabled={isClearing}
              className="px-4 py-2.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-900/30 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer border border-rose-200/50 dark:border-rose-800/50"
            >
              {isClearing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              <span className="hidden sm:inline">{isFr ? "Effacer l'historique" : "Clear History"}</span>
            </button>
          )}`;
  content = content.replace(match[0], newButtons);
} else {
  console.log("Could not find refresh button");
}

fs.writeFileSync(path, content);
