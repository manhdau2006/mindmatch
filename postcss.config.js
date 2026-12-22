import tailwind from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import { darkPalette } from './build/darkPalette.js';

export default { plugins: [tailwind(), autoprefixer(), darkPalette] };
