const fs = require('fs');
const path = 'src/ProjectDirectory.tsx';
let content = fs.readFileSync(path, 'utf8');

const searchHtmlOld = `<input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isFr ? "Rechercher une entreprise, un compte, un agent..." : "Search company, account, agent..."}
                className="w-full pl-10 pr-24 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white focus:ring-2 focus:ring-[#FC9905] outline-none shadow-sm"
              />`;

const searchHtmlNew = `<input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isFr ? "Rechercher une entreprise, un compte, un agent..." : "Search company, account, agent..."}
                className="w-full pl-10 pr-32 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white focus:ring-2 focus:ring-[#FC9905] outline-none shadow-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-24 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                  title={isFr ? "Effacer la recherche" : "Clear search"}
                >
                  <X className="w-4 h-4" />
                </button>
              )}`;

content = content.replace(searchHtmlOld, searchHtmlNew);
fs.writeFileSync(path, content);
