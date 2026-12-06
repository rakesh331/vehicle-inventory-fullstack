import { BrowserRouter, Route, Routes } from "react-router-dom";
import { CarsPage } from "../features/cars/pages/CarsPage";
import VehicleDirectoryPage from "../pages/VehicleDirectoryPage";

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<CarsPage />} />
        <Route path="/makes" element={<VehicleDirectoryPage />} />
      </Routes>
    </BrowserRouter>
  );
}
