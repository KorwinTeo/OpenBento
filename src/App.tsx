import { MotionConfig } from 'framer-motion';
import { AppErrorBoundary } from './core/AppErrorBoundary';
import { CanvasLayout } from './core/CanvasLayout';
import { pageConfig } from './data/page.config';

export function App() {
  return (
    <AppErrorBoundary>
      <MotionConfig reducedMotion="user">
        <CanvasLayout config={pageConfig} />
      </MotionConfig>
    </AppErrorBoundary>
  );
}

export default App;
