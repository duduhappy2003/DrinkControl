import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: () => import('@/views/HomeView.vue') },
    { path: '/log', name: 'log', component: () => import('@/views/LogView.vue') },
    { path: '/drinks', name: 'drinks', component: () => import('@/views/DrinksView.vue') },
    {
      path: '/drinks/new',
      name: 'drink-new',
      component: () => import('@/views/DrinkEditView.vue'),
    },
    {
      path: '/drinks/:id/edit',
      name: 'drink-edit',
      component: () => import('@/views/DrinkEditView.vue'),
      props: true,
    },
    { path: '/stats', name: 'stats', component: () => import('@/views/StatsView.vue') },
    {
      path: '/entries/:id/edit',
      name: 'entry-edit',
      component: () => import('@/views/EntryEditView.vue'),
      props: true,
    },
    { path: '/calendar', name: 'calendar', component: () => import('@/views/CalendarView.vue') },
    { path: '/settings', name: 'settings', component: () => import('@/views/SettingsView.vue') },
    { path: '/goals', name: 'goals', component: () => import('@/views/GoalsView.vue') },
    { path: '/about', name: 'about', component: () => import('@/views/AboutView.vue') },
    { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue') },
    { path: '/register', name: 'register', component: () => import('@/views/RegisterView.vue') },
    { path: '/account', name: 'account', component: () => import('@/views/AccountView.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})

export default router
