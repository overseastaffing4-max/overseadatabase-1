const fs = require('fs');
const path = 'src/components/settings/SettingsHistoryTab.tsx';
let content = fs.readFileSync(path, 'utf8');

const refreshHtmlOld = `<button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="p-2 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 disabled:opacity-50"
              title={isFr ? "Actualiser" : "Refresh"}
            >
              <RotateCw className={\`w-4 h-4 \${isRefreshing ? 'animate-spin text-[#FC9905]' : ''}\`} />
            </button>`;

const refreshHtmlNew = `<button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="p-2 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 disabled:opacity-50"
              title={isFr ? "Actualiser" : "Refresh"}
            >
              <RotateCw className={\`w-4 h-4 \${isRefreshing ? 'animate-spin text-[#FC9905]' : ''}\`} />
            </button>
            {(session?.role === 'Super Admin' || session?.role === 'Supreme Admin') && (
              <button
                onClick={clearHistory}
                disabled={isClearing}
                className="p-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-900/30 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-400 rounded-xl transition-colors cursor-pointer border border-rose-200/50 dark:border-rose-800/50"
                title={isFr ? "Effacer l'historique" : "Clear History"}
              >
                {isClearing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              </button>
            )}`;

content = content.replace(refreshHtmlOld, refreshHtmlNew);
fs.writeFileSync(path, content);
