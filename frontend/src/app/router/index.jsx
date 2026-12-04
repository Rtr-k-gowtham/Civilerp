import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useModules } from '../../contexts/ModulesContext';
import AppShell from '../../components/layout/AppShell';
import LoginPage from '../../features/auth/LoginPage';
import DashboardPage from '../../features/dashboard/DashboardPage';
import SubcontractorsPage from '../../features/subcontracts/pages/SubcontractorsPage';
import WorkOrdersPage from '../../features/subcontracts/pages/WorkOrdersPage';
import MaistrySlipPage from '../../features/subcontracts/pages/MaistrySlipPage';
import SubcontractorTypesPage from '../../features/masters/pages/SubcontractorTypesPage';
import SitesListPage from '../../features/sites/pages/SitesListPage';
import SiteDashboardPage from '../../features/sites/pages/SiteDashboardPage';
import SiteFormPage from '../../features/sites/pages/SiteFormPage';
import ProjectsListPage from '../../features/projects/pages/ProjectsListPage';
import ProjectOverviewPage from '../../features/projects/pages/ProjectOverviewPage';
import ReportsHubPage from '../../features/reports/pages/ReportsHubPage';
import UsersPage from '../../features/users/pages/UsersPage';
import SettingsPage from '../../features/settings/pages/SettingsPage';
import RolesMatrixPage from '../../features/roles/pages/RolesMatrixPage';
import ClientsPage from '../../features/clients/pages/ClientsPage';

function RM({ moduleCode, permission, component: Component, props = {} }) {
  const { hasPermission } = useAuth();
  const { isModuleEnabled } = useModules();

  if (moduleCode && !isModuleEnabled(moduleCode)) {
    return <Navigate to="/" replace />;
  }
  if (permission && !hasPermission(permission)) {
    return (
      <div className="p-8 text-center text-sm text-rose-600">
        Access denied: missing permission <code>{permission}</code>.
      </div>
    );
  }
  return <Component {...props} />;
}

export default function AppRouter() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading Civil ERP...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route
            path="/subcontractors"
            element={<RM moduleCode="SUBCONTRACTS" permission="subcontractors.view" component={SubcontractorsPage} />}
          />
          <Route
            path="/work-orders"
            element={<RM moduleCode="SUBCONTRACTS" permission="subcontractors.view" component={WorkOrdersPage} />}
          />
          <Route
            path="/maistry-slip"
            element={<RM moduleCode="SUBCONTRACTS" permission="subcontractors.view" component={MaistrySlipPage} />}
          />
          <Route
            path="/masters/subcontractor-types"
            element={<RM moduleCode="SUBCONTRACTS" permission="subcontractors.view" component={SubcontractorTypesPage} />}
          />
          <Route
            path="/sites"
            element={<RM moduleCode="SITES" permission="site.view" component={SitesListPage} />}
          />
          <Route
            path="/sites/new"
            element={<RM moduleCode="SITES" permission="site.create" component={SiteFormPage} />}
          />
          <Route
            path="/sites/:siteId/edit"
            element={<RM moduleCode="SITES" permission="site.update" component={SiteFormPage} />}
          />
          <Route
            path="/sites/:siteId/:tab?"
            element={<RM moduleCode="SITES" permission="site.view" component={SiteDashboardPage} />}
          />
          <Route
            path="/projects"
            element={<RM moduleCode="PROJECTS" permission="project.view" component={ProjectsListPage} />}
          />
          <Route
            path="/projects/:id"
            element={<RM moduleCode="PROJECTS" permission="project.view" component={ProjectOverviewPage} />}
          />
          <Route
            path="/clients"
            element={<ClientsPage />}
          />
          <Route
            path="/reports/subcontracts"
            element={<RM moduleCode="REPORTS" permission="report.view" component={ReportsHubPage} props={{ initialTab: 'subcontracts' }} />}
          />
          <Route
            path="/reports/*"
            element={<RM moduleCode="REPORTS" permission="report.view" component={ReportsHubPage} />}
          />
          <Route
            path="/users"
            element={<RM permission="users.manage" component={UsersPage} />}
          />
          <Route
            path="/roles"
            element={<RM permission="users.manage" component={RolesMatrixPage} />}
          />
          <Route
            path="/settings"
            element={<RM permission="users.manage" component={SettingsPage} />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
