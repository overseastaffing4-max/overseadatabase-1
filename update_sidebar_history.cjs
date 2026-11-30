const fs = require('fs');
const path = 'src/SettingsPage.tsx';
let content = fs.readFileSync(path, 'utf8');

// Add the import for last connection logic
content = content.replace(
  /import \{ useLanguage \} from '.\/LanguageContext';/,
  `import { useLanguage } from './LanguageContext';\nimport { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';\nimport { db } from './firebase';`
);

// Add state for last connected user
content = content.replace(
  /  const \[isMobileMenuOpen, setIsMobileMenuOpen\] = useState\(false\);/,
  `  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);\n  const [lastConnected, setLastConnected] = useState<string | null>(null);\n\n  useEffect(() => {\n    const fetchLastConnection = async () => {\n      try {\n        const q = query(collection(db, 'history'), where('action', '==', 'Connected to Settings'), orderBy('timestamp', 'desc'), limit(1));\n        const snap = await getDocs(q);\n        if (!snap.empty) {\n          const data = snap.docs[0].data();\n          if (data.user) {\n            setLastConnected(data.user);\n          }\n        }\n      } catch (err) {\n        console.error('Error fetching last connection:', err);\n      }\n    };\n    fetchLastConnection();\n  }, []);`
);

// Add the last connected display to the sidebar footer
const footerRegex = /\{\/\* Language Switcher \*\/\}/;
const lastConnectedHtml = `{/* Last Connected User */}
            {lastConnected && (
              <div className="p-2.5 bg-gray-50 dark:bg-gray-800/60 rounded-xl flex items-center justify-between text-xs">
                <div className="flex flex-col text-gray-600 dark:text-gray-400">
                  <span className="text-[10px] uppercase font-bold text-gray-400">{isFr ? "Dernière connexion par" : "Last connected by"}</span>
                  <span className="text-xs font-semibold text-gray-900 dark:text-gray-200">{lastConnected}</span>
                </div>
              </div>
            )}
            
            {/* Language Switcher */}`;

content = content.replace(footerRegex, lastConnectedHtml);

fs.writeFileSync(path, content);
