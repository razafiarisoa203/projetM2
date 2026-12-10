import { handleNavClick } from "../utils/scrollToSection";
import { Link, useNavigate } from "react-router-dom";
import { useState, useEffect, useContext } from "react";
import { useTranslation } from 'react-i18next';
import { User, Globe, Menu, X, Sun, Moon } from "lucide-react";
import { AuthContext } from "../context/AuthContext";
import { loginWithYaho, registerWithYaho } from "../auth/authActions";

function NavigationBar({ activeSection, setActiveSection }) {
  const { t, i18n } = useTranslation();
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [isLanguageOpen, setIsLanguageOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [currentLanguage, setCurrentLanguage] = useState(i18n.language);
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('darkMode') === 'true';
  });

  const toggleDarkMode = () => {
    const newDarkMode = !darkMode;
    setDarkMode(newDarkMode);
    localStorage.setItem('darkMode', newDarkMode);
    if (newDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  useEffect(() => {
    const handleLanguageChange = (lng) => setCurrentLanguage(lng);
    i18n.on('languageChanged', handleLanguageChange);
    return () => i18n.off('languageChanged', handleLanguageChange);
  }, [i18n]);

  // Mettre à jour le document title et la direction du texte en fonction de la langue
  useEffect(() => {
    document.documentElement.lang = i18n.language;
    document.documentElement.dir = i18n.language === 'ar' ? 'rtl' : 'ltr';
  }, [i18n.language]);
  
  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
    setIsLanguageOpen(false);
  };

  const handleAuthClick = () => {
    if (user) {
      navigate('/dashboard-client');
    } else {
      loginWithYaho();
    }
  };

  const userName =
    user?.user_pseudo ||
    user?.username ||
    user?.name ||
    [user?.citizen_name, user?.citizen_lastname].filter(Boolean).join(" ") ||
    t('common.connected');

  const handleClick = (e, section) => {
    handleNavClick(e, section);
    setActiveSection(section);
    setIsMobileMenuOpen(false); // Close mobile menu on click
  };

  return (
    <nav className="px-4 md:px-10 bg-cover bg-center bg-no-repeat bg-white shadow-sm w-full z-50">
      <div className="flex items-center justify-between h-16">
        {/* Navigation desktop */}
        <div className="hidden md:flex items-center space-x-8">
          {["accueil", "actes-urbanisme", "objectifs", "services"].map((section) => (
            <a
              key={section}
              href={`#${section}`}
              onClick={(e) => handleClick(e, section)}
              className={`px-3 py-2 text-sm font-medium cursor-pointer transition-colors duration-300 ${
                activeSection === section 
                  ? "text-[#269745] border-b-2 border-[#269745]" 
                  : "text-gray-800 hover:text-[#269745]"
              }`}
            >
              {section === "accueil" && t('navigation.home')}
              {section === "actes-urbanisme" && t('navigation.urbanismActs')}
              {section === "objectifs" && t('navigation.objectives')}
              {section === "services" && t('navigation.services')}
            </a>
          ))}
        </div>

        {/* Bouton connexion & langue desktop */}
        <div className="hidden md:flex items-center space-x-4">
          <button
            onClick={toggleDarkMode}
            className="p-2 text-gray-700 hover:text-[#269745] dark:text-gray-200 dark:hover:text-white transition-colors"
            aria-label={darkMode ? 'Désactiver le mode sombre' : 'Activer le mode sombre'}
          >
            {darkMode ? (
              <Sun className="w-5 h-5" />
            ) : (
              <Moon className="w-5 h-5" />
            )}
          </button>
          <button
            onClick={handleAuthClick}
            className="bg-[#269745] text-white px-4 py-2 rounded-lg hover:bg-[#1e7e3a] flex items-center space-x-2 transition-colors duration-300"
          >
            <User className="w-4 h-4" />
            <span>{user ? userName : t('common.login')}</span>
          </button>
          {!user && (
            <button
              onClick={registerWithYaho}
              className="border-2 border-[#269745] text-[#269745] px-4 py-1.5 rounded-lg hover:bg-[#269745] hover:text-white flex items-center space-x-2 transition-colors duration-300"
            >
              <span>{t('common.register')}</span>
            </button>
          )}

          <div className="relative">
            <button
              onClick={() => setIsLanguageOpen(!isLanguageOpen)}
              className="flex items-center space-x-1 text-gray-800 hover:text-[#269745] dark:text-green-500 dark:hover:text-green-400 transition-colors"
            >
              <Globe className="w-5 h-5" />
              <span className="text-sm font-medium">{currentLanguage.toUpperCase()}</span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className={`h-4 w-4 transition-transform ${isLanguageOpen ? "rotate-180" : ""}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {isLanguageOpen && (
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg py-1 z-50">
                <button
                  onClick={() => changeLanguage('fr')}
                  className={`block px-4 py-2 text-sm w-full text-left ${
                    i18n.language === 'fr' 
                      ? 'bg-gray-100 dark:bg-gray-800 text-[#269745] dark:text-green-400 font-medium' 
                      : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
                >
                  {t('languages.fr')}
                </button>
                <button
                  onClick={() => changeLanguage('mg')}
                  className={`block px-4 py-2 text-sm w-full text-left ${
                    i18n.language === 'mg' 
                      ? 'bg-gray-100 dark:bg-gray-800 text-[#269745] dark:text-green-400 font-medium' 
                      : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
                >
                  {t('languages.mg')}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Mobile menu button */}
        <div className="md:hidden flex items-center">
          <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {isMobileMenuOpen && (
        <div className="md:hidden absolute top-16 left-0 right-0 bg-white shadow-md py-2 z-40">
          {["accueil", "actes-urbanisme", "objectifs", "services"].map((section) => {
            let sectionName = '';
            switch (section) {
              case 'accueil':
                sectionName = t('navigation.home');
                break;
              case 'actes-urbanisme':
                sectionName = t('navigation.urbanismActs');
                break;
              case 'objectifs':
                sectionName = t('navigation.objectives');
                break;
              case 'services':
                sectionName = t('navigation.services');
                break;
              default:
                sectionName = section;
            }
            
            return (
              <a
                key={section}
                href={`#${section}`}
                onClick={(e) => handleClick(e, section)}
                className={`block px-4 py-2 text-base font-medium ${
                  activeSection === section 
                    ? "text-[#269745] border-l-4 border-[#269745] bg-green-50" 
                    : "text-gray-800 hover:text-[#269745]"
                }`}
              >
                {sectionName}
              </a>
            );
          })}
          <div className="border-t border-gray-200 my-2"></div>
          <button
            onClick={() => {
              handleAuthClick();
              setIsMobileMenuOpen(false);
            }}
            className="block px-4 py-2 text-base font-medium text-gray-800 hover:text-[#269745] flex items-center space-x-2"
          >
            <User className="w-4 h-4" />
            <span>{user ? userName : t('common.login')}</span>
          </button>
          {!user && (
            <button
              onClick={() => {
                registerWithYaho();
                setIsMobileMenuOpen(false);
              }}
              className="block px-4 py-2 text-base font-medium text-[#269745] hover:underline flex items-center space-x-2"
            >
              <span>{t('common.register')}</span>
            </button>
          )}
          <div className="px-4 py-2">
            <div className="flex items-center space-x-2 text-gray-800">
              <Globe className="w-5 h-5" />
              <span className="text-base font-medium">{t('common.language')}</span>
            </div>
            <div className="mt-2 space-y-1">
              <button
                onClick={() => {
                  changeLanguage('fr');
                  setIsMobileMenuOpen(false);
                }}
                className={`block w-full text-left px-4 py-2 text-sm rounded ${
                  i18n.language === 'fr' 
                    ? 'bg-gray-100 text-[#269745] font-medium' 
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                {t('languages.fr')}
              </button>
              <button
                onClick={() => {
                  changeLanguage('mg');
                  setIsMobileMenuOpen(false);
                }}
                className={`block w-full text-left px-4 py-2 text-sm rounded ${
                  i18n.language === 'mg' 
                    ? 'bg-gray-100 text-[#269745] font-medium' 
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                {t('languages.mg')}
              </button>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}

export default NavigationBar;