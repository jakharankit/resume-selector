import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import CandidatePage from "./pages/Candidate";
import Home from "./pages/Home";
import PostingPage from "./pages/Posting";
import Results from "./pages/Results";
import Shortlisted from "./pages/Shortlisted";
import Screenings from "./pages/Screenings";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/screenings" element={<Screenings />} />
        <Route path="/shortlisted" element={<Shortlisted />} />
        <Route path="/posting" element={<PostingPage />} />
        <Route path="*" element={<p className="text-muted">Page not found.</p>} />
        <Route path="/runs/:id" element={<Results />} />
        <Route path="/runs/:id/candidates/:cid" element={<CandidatePage />} />
      </Route>
    </Routes>
  );
}
