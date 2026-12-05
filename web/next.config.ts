import type { NextConfig } from 'next';
// devIndicators : le badge « N » de Next en mode dev masquait la barre de navigation sur téléphone.
const nextConfig: NextConfig = { reactStrictMode: true, devIndicators: false };
export default nextConfig;
