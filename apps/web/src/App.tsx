import { Route, Routes } from "react-router-dom";

export default function App() {
  return (
    <Routes>
      <Route
        path="*"
        element={
          <main>
            <h1>Quiz App</h1>
            <p>V1.0 MVP workspace ready.</p>
          </main>
        }
      />
    </Routes>
  );
}
