import '@/styles/index.css';

import { BrowserRouter } from 'react-router-dom';
import { Toaster } from "react-hot-toast";

import AppRoute from '@/app/routes/AppRoute.jsx';
import ScrollToTop from '@/components/ui/ScrollToTop.jsx';

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <AppRoute />
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 2000,
        }}
      />
    </BrowserRouter>
  );
}

export default App;