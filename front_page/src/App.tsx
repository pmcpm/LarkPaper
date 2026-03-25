import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { DndContext } from '@dnd-kit/core';
import Layout from './components/Layout';
import GeneratorPage from './pages/GeneratorPage';
import DataManagerPage from './pages/DataManagerPage';

function App() {
  return (
    <BrowserRouter>
      <DndContext>
        <Layout>
          <Routes>
            <Route path="/" element={<Navigate to="/datamanager" replace />} />
            <Route path="/datamanager" element={<DataManagerPage />} />
            <Route path="/generator" element={<GeneratorPage />} />
          </Routes>
        </Layout>
      </DndContext>
    </BrowserRouter>
  );
}

export default App;
