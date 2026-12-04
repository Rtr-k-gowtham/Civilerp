import React, { createContext, useContext, useState } from 'react';

const DEFAULT_MODULES = {
  SUBCONTRACTS: true,
  SITES: true,
  PROJECTS: true,
  REPORTS: true,
  BOQ: true,
  LABOUR: true,
  ATTENDANCE: true,
  MATERIALS: true,
  EXPENSES: true,
  PHOTOS: true,
  DOCUMENTS: true,
  ISSUES: true,
};

const ModulesContext = createContext(null);

export function ModulesProvider({ children }) {
  const [modules, setModules] = useState(DEFAULT_MODULES);

  const isModuleEnabled = (code) => {
    if (!code) return true;
    return modules[code] !== false;
  };

  const toggleModule = (code) => {
    setModules((prev) => ({ ...prev, [code]: !prev[code] }));
  };

  return (
    <ModulesContext.Provider value={{ modules, isModuleEnabled, toggleModule }}>
      {children}
    </ModulesContext.Provider>
  );
}

export function useModules() {
  return useContext(ModulesContext);
}
