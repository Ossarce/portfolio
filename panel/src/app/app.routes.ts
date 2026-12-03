import { Routes } from '@angular/router';
import { signedIn, signedOut } from './core/auth';
import { Shell } from './shell';

export const routes: Routes = [
  { path: 'entrar', canActivate: [signedOut], title: 'Entrar · Panel', loadComponent: () => import('./login') },
  {
    path: '',
    component: Shell,
    canActivate: [signedIn],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'proyectos' },
      { path: 'proyectos', title: 'Proyectos · Panel', loadComponent: () => import('./projects/project-list') },
      { path: 'proyectos/nuevo', title: 'Nuevo proyecto · Panel', loadComponent: () => import('./projects/project-edit') },
      { path: 'proyectos/:id', title: 'Proyecto · Panel', loadComponent: () => import('./projects/project-edit') },
      { path: 'perfil', title: 'Perfil · Panel', loadComponent: () => import('./profile') },
      { path: 'experiencia', title: 'Experiencia · Panel', loadComponent: () => import('./experience') },
      { path: 'publicaciones', title: 'Publicaciones · Panel', loadComponent: () => import('./publish') },
    ],
  },
  { path: '**', redirectTo: '' },
];
