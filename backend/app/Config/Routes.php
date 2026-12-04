<?php

use CodeIgniter\Router\RouteCollection;

/** @var RouteCollection $routes */
$routes->get('/', 'Home::index');

// CORS Preflight
$routes->options('api/(:any)', static function () {
    return service('response')->setStatusCode(204);
});

// Public Auth & Health
$routes->get('api/health', 'Api\AuthController::health');
$routes->post('api/auth/login', 'Api\AuthController::login');

// Authenticated API Routes
$routes->group('api', ['filter' => 'apiAuth', 'namespace' => 'App\Controllers\Api'], static function ($routes) {
    $routes->get('auth/me', 'AuthController::me');
    $routes->post('auth/change-password', 'AuthController::changePassword');

    // User Management & Password Reset
    $routes->get('users/masters', 'UsersController::masters', ['filter' => 'apiPermission:users.manage']);
    $routes->get('users', 'UsersController::index', ['filter' => 'apiPermission:users.manage']);
    $routes->post('users', 'UsersController::create', ['filter' => 'apiPermission:users.manage']);
    $routes->patch('users/(:num)', 'UsersController::update/$1', ['filter' => 'apiPermission:users.manage']);
    $routes->put('users/(:num)', 'UsersController::update/$1', ['filter' => 'apiPermission:users.manage']);
    $routes->delete('users/(:num)', 'UsersController::delete/$1', ['filter' => 'apiPermission:users.manage']);
    $routes->post('users/(:num)/toggle-status', 'UsersController::toggleStatus/$1', ['filter' => 'apiPermission:users.manage']);
    $routes->post('users/(:num)/reset-password', 'UsersController::resetPassword/$1', ['filter' => 'apiPermission:users.manage']);

    // Settings (Email / SMTP Configuration)
    $routes->get('settings/email', 'SettingsController::getEmail', ['filter' => 'apiPermission:users.manage']);
    $routes->post('settings/email', 'SettingsController::saveEmail', ['filter' => 'apiPermission:users.manage']);
    $routes->post('settings/email/test', 'SettingsController::testEmail', ['filter' => 'apiPermission:users.manage']);

    // Roles & Permissions Matrix
    $routes->get('roles', 'RolesController::index', ['filter' => 'apiPermission:users.manage']);
    $routes->post('roles', 'RolesController::create', ['filter' => 'apiPermission:users.manage']);
    $routes->put('roles/matrix', 'RolesController::saveMatrix', ['filter' => 'apiPermission:users.manage']);
    $routes->delete('roles/(:segment)', 'RolesController::delete/$1', ['filter' => 'apiPermission:users.manage']);

    // Client Master
    $routes->get('clients', 'ClientsController::index');
    $routes->post('clients', 'ClientsController::create');
    $routes->patch('clients/(:num)', 'ClientsController::update/$1');
    $routes->put('clients/(:num)', 'ClientsController::update/$1');
    $routes->delete('clients/(:num)', 'ClientsController::delete/$1');
    $routes->post('clients/(:num)/toggle-status', 'ClientsController::toggleStatus/$1');

    // Work Orders & Work Breakdown
    $routes->get('work-orders/masters', 'WorkOrdersController::masters');
    $routes->get('work-orders', 'WorkOrdersController::index');
    $routes->post('work-orders', 'WorkOrdersController::create');
    $routes->patch('work-orders/(:num)', 'WorkOrdersController::update/$1');
    $routes->put('work-orders/(:num)', 'WorkOrdersController::update/$1');
    $routes->post('work-orders/(:num)/certify', 'WorkOrdersController::certifyBill/$1');
    $routes->delete('work-orders/(:num)', 'WorkOrdersController::delete/$1');

    // Maistry Weekly Payment Slips
    $routes->get('maistry-slips', 'MaistrySlipsController::index');
    $routes->get('maistry-slips/aggregate', 'MaistrySlipsController::aggregate');
    $routes->post('maistry-slips', 'MaistrySlipsController::save');
    $routes->post('maistry-slips/(:num)/approve', 'MaistrySlipsController::approve/$1');
    $routes->delete('maistry-slips/(:num)', 'MaistrySlipsController::delete/$1');

    // Settings (Email / SMTP Configuration)
    $routes->get('settings/email', 'SettingsController::getEmail', ['filter' => 'apiPermission:users.manage']);
    $routes->post('settings/email', 'SettingsController::saveEmail', ['filter' => 'apiPermission:users.manage']);
    $routes->post('settings/email/test', 'SettingsController::testEmail', ['filter' => 'apiPermission:users.manage']);

    // Roles & Permissions Matrix
    $routes->get('roles', 'RolesController::index', ['filter' => 'apiPermission:users.manage']);
    $routes->post('roles', 'RolesController::create', ['filter' => 'apiPermission:users.manage']);
    $routes->put('roles/matrix', 'RolesController::saveMatrix', ['filter' => 'apiPermission:users.manage']);
    $routes->delete('roles/(:segment)', 'RolesController::delete/$1', ['filter' => 'apiPermission:users.manage']);

    // Client Master
    $routes->get('clients', 'ClientsController::index');
    $routes->post('clients', 'ClientsController::create');
    $routes->patch('clients/(:num)', 'ClientsController::update/$1');
    $routes->put('clients/(:num)', 'ClientsController::update/$1');
    $routes->delete('clients/(:num)', 'ClientsController::delete/$1');
    $routes->post('clients/(:num)/toggle-status', 'ClientsController::toggleStatus/$1');

    // Work Orders & Work Breakdown
    $routes->get('work-orders/masters', 'WorkOrdersController::masters');
    $routes->get('work-orders', 'WorkOrdersController::index');
    $routes->post('work-orders', 'WorkOrdersController::create');
    $routes->patch('work-orders/(:num)', 'WorkOrdersController::update/$1');
    $routes->put('work-orders/(:num)', 'WorkOrdersController::update/$1');
    $routes->post('work-orders/(:num)/certify', 'WorkOrdersController::certifyBill/$1');
    $routes->delete('work-orders/(:num)', 'WorkOrdersController::delete/$1');

    // Maistry Weekly Payment Slips
    $routes->get('maistry-slips', 'MaistrySlipsController::index');
    $routes->get('maistry-slips/aggregate', 'MaistrySlipsController::aggregate');
    $routes->post('maistry-slips', 'MaistrySlipsController::save');
    $routes->post('maistry-slips/(:num)/approve', 'MaistrySlipsController::approve/$1');
    $routes->delete('maistry-slips/(:num)', 'MaistrySlipsController::delete/$1');

    // Module 1 & 2: Subcontractors & Types/Templates
    $routes->get('subcontracts/masters', 'SubcontractMastersController::masters', ['filter' => 'apiPermission:subcontractors.view']);
    $routes->get('subcontracts/contractors', 'SubcontractMastersController::contractors', ['filter' => 'apiPermission:subcontractors.view']);
    $routes->post('subcontracts/contractors', 'SubcontractMastersController::create', ['filter' => 'apiPermission:subcontractors.manage']);
    $routes->get('subcontracts/contractors/(:num)', 'SubcontractMastersController::contractor/$1', ['filter' => 'apiPermission:subcontractors.view']);
    $routes->put('subcontracts/contractors/(:num)', 'SubcontractMastersController::update/$1', ['filter' => 'apiPermission:subcontractors.manage']);
    $routes->patch('subcontracts/contractors/(:num)', 'SubcontractMastersController::update/$1', ['filter' => 'apiPermission:subcontractors.manage']);
    $routes->delete('subcontracts/contractors/(:num)', 'SubcontractMastersController::delete/$1', ['filter' => 'apiPermission:subcontractors.manage']);
    $routes->post('subcontracts/contractors/(:num)/toggle-status', 'SubcontractMastersController::toggleStatus/$1', ['filter' => 'apiPermission:subcontractors.manage']);
    $routes->post('subcontracts/contractors/(:num)/documents', 'SubcontractMastersController::addDocument/$1', ['filter' => 'apiPermission:subcontractors.manage']);
    $routes->post('subcontracts/contractors/(:num)/documents/(:num)/verify', 'SubcontractMastersController::verifyDocument/$1/$2', ['filter' => 'apiPermission:subcontractors.manage']);

    $routes->get('subcontracts/types', 'SubcontractMastersController::types', ['filter' => 'apiPermission:subcontractors.view']);
    $routes->post('subcontracts/types', 'SubcontractMastersController::saveType', ['filter' => 'apiPermission:subcontractors.manage']);
    $routes->put('subcontracts/types/(:num)', 'SubcontractMastersController::saveType/$1', ['filter' => 'apiPermission:subcontractors.manage']);
    $routes->patch('subcontracts/types/(:num)', 'SubcontractMastersController::saveType/$1', ['filter' => 'apiPermission:subcontractors.manage']);
    $routes->delete('subcontracts/types/(:num)', 'SubcontractMastersController::deleteType/$1', ['filter' => 'apiPermission:subcontractors.manage']);
    $routes->get('subcontracts/types/(:num)/templates', 'SubcontractMastersController::typeTemplates/$1', ['filter' => 'apiPermission:subcontractors.view']);
    $routes->post('subcontracts/types/(:num)/templates', 'SubcontractMastersController::createTypeTemplate/$1', ['filter' => 'apiPermission:subcontractors.manage']);
    $routes->patch('subcontracts/types/(:num)/templates/(:num)', 'SubcontractMastersController::updateTypeTemplate/$1/$2', ['filter' => 'apiPermission:subcontractors.manage']);
    $routes->delete('subcontracts/types/(:num)/templates/(:num)', 'SubcontractMastersController::deleteTypeTemplate/$1/$2', ['filter' => 'apiPermission:subcontractors.manage']);
    $routes->post('subcontracts/types/(:num)/templates/reorder', 'SubcontractMastersController::reorderTypeTemplates/$1', ['filter' => 'apiPermission:subcontractors.manage']);

    // Module 3: Project Sites & Dashboard
    $routes->get('site-map-locations', 'ProjectSitesController::mapLocations');
    $routes->get('site-form-masters', 'ProjectSitesController::formMasters');
    $routes->get('sites', 'ProjectSitesController::index', ['filter' => 'apiPermission:site.view']);
    $routes->post('sites', 'ProjectSitesController::create', ['filter' => 'apiPermission:site.create']);
    $routes->get('sites/(:num)', 'ProjectSitesController::show/$1', ['filter' => 'apiPermission:site.view']);
    $routes->put('sites/(:num)', 'ProjectSitesController::update/$1', ['filter' => 'apiPermission:site.update']);
    $routes->patch('sites/(:num)', 'ProjectSitesController::update/$1', ['filter' => 'apiPermission:site.update']);
    $routes->delete('sites/(:num)', 'ProjectSitesController::delete/$1', ['filter' => 'apiPermission:site.delete']);
    $routes->get('sites/(:num)/dashboard', 'ProjectSitesController::dashboard/$1', ['filter' => 'apiPermission:site.view']);
    $routes->get('sites/(:num)/status-history', 'ProjectSitesController::statusHistory/$1', ['filter' => 'apiPermission:site.view']);
    $routes->post('sites/(:num)/change-status', 'ProjectSitesController::changeStatus/$1', ['filter' => 'apiPermission:site.update']);
    $routes->get('sites/(:num)/labour-entries', 'ProjectSitesController::labourEntries/$1', ['filter' => 'apiPermission:site.view']);
    $routes->post('sites/(:num)/labour-entries', 'ProjectSitesController::saveLabourEntry/$1', ['filter' => 'apiPermission:site.update']);
    $routes->delete('sites/(:num)/labour-entries/(:num)', 'ProjectSitesController::deleteLabourEntry/$1/$2', ['filter' => 'apiPermission:site.update']);

    // Module 4: Projects
    $routes->get('projects', 'ProjectsController::index', ['filter' => 'apiPermission:project.view']);
    $routes->post('projects', 'ProjectsController::create', ['filter' => 'apiPermission:project.create']);
    $routes->get('projects/(:num)', 'ProjectsController::show/$1', ['filter' => 'apiPermission:project.view']);
    $routes->put('projects/(:num)', 'ProjectsController::update/$1', ['filter' => 'apiPermission:project.update']);
    $routes->patch('projects/(:num)', 'ProjectsController::update/$1', ['filter' => 'apiPermission:project.update']);
    $routes->delete('projects/(:num)', 'ProjectsController::delete/$1', ['filter' => 'apiPermission:project.delete']);
    $routes->get('projects/(:num)/status-history', 'ProjectsController::statusHistory/$1', ['filter' => 'apiPermission:project.view']);
    $routes->post('projects/(:num)/change-status', 'ProjectsController::changeStatus/$1', ['filter' => 'apiPermission:project.change_status']);
    $routes->get('projects/(:num)/team-members', 'ProjectsController::teamMembers/$1', ['filter' => 'apiPermission:project.view']);
    $routes->post('projects/(:num)/team-members', 'ProjectsController::addTeamMember/$1', ['filter' => 'apiPermission:project.update']);
    $routes->delete('projects/(:num)/team-members/(:num)', 'ProjectsController::deleteTeamMember/$1/$2', ['filter' => 'apiPermission:project.update']);
    $routes->post('projects/(:num)/milestones', 'ProjectsController::addMilestone/$1', ['filter' => 'apiPermission:project.update']);

    // Module 5: Reports & Analytics
    $routes->group('reports', ['filter' => 'apiPermission:report.view'], static function ($routes) {
        $routes->get('daily-progress', 'DashboardReportsController::dailyProgress');
        $routes->get('project-cost', 'DashboardReportsController::costReport');
        $routes->get('labour', 'DashboardReportsController::labourReport');
        $routes->get('materials', 'DashboardReportsController::materialReport');
        $routes->get('subcontracts', 'DashboardReportsController::subcontractReport');
        $routes->get('expenses', 'DashboardReportsController::expenseReport');
    });
});
