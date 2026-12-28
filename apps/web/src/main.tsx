import { MotionProvider } from './experience/MotionProvider';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './app/providers/auth';
import { DisplayProvider } from './features/accessibility/DisplayOptions';
import { App } from './app/routing/App';
import './styles/tokens/global.css';
import './styles/public/experience.css';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/noto-serif/400-italic.css';
import '@fontsource-variable/cormorant-garamond';
import '@fontsource-variable/noto-serif-jp';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import './styles/themes/modern-japan.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <DisplayProvider>
          <MotionProvider>
            <App />
          </MotionProvider>
        </DisplayProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);

import './styles/public/restaurant-hero.css';
import './styles/themes/workspace.css';
import './styles/themes/navigation.css';
import './styles/themes/tokyo-neo-zen.css';
import './styles/public/home-journey.css';
import './styles/public/menu-explore.css';
import './styles/public/ramen-customizer.css';
import './features/floor-plan/floor-map.css';
import './styles/public/visual-booking.css';
import './features/omakase/omakase.css';
import './styles/themes/accessibility.css';
import './styles/public/cinema.css';
import './styles/public/chapters.css';
import './animations/motion.css';
import './animations/details.css';
