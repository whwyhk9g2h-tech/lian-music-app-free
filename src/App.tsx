import { Route, Routes } from 'react-router-dom';
import AppShell from '@/components/layout/AppShell';
import HomePage from '@/pages/HomePage';
import SearchPage from '@/pages/SearchPage';
import LibraryPage from '@/pages/LibraryPage';
import AlbumPage from '@/pages/AlbumPage';
import ArtistPage from '@/pages/ArtistPage';
import PlaylistPage from '@/pages/PlaylistPage';
import GenrePage from '@/pages/GenrePage';
import LikedPage from '@/pages/LikedPage';
import LocalFilesPage from '@/pages/LocalFilesPage';
import AboutPage from '@/pages/AboutPage';
import RadioPage from '@/pages/RadioPage';
import NotFoundPage from '@/pages/NotFoundPage';

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<HomePage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="library" element={<LibraryPage />} />
        <Route path="library/liked" element={<LikedPage />} />
        <Route path="library/local" element={<LocalFilesPage />} />
        <Route path="album/:id" element={<AlbumPage />} />
        <Route path="artist/:id" element={<ArtistPage />} />
        <Route path="playlist/:id" element={<PlaylistPage />} />
        <Route path="genre/:tag" element={<GenrePage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="radio" element={<RadioPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
