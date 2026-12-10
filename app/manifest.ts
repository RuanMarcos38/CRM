import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'CRM',
    short_name: 'CRM',
    description: 'Gestão comercial, atendimento e relacionamento.',
    start_url: '/app',
    display: 'standalone',
    background_color: '#F4F7FC',
    theme_color: '#07152E',
    orientation: 'any',
    icons: [{ src: '/crm-icon.svg', sizes: 'any', type: 'image/svg+xml' }]
  };
}
