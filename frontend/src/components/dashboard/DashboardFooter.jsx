
import "./DashboardFooter.css";

function DashboardFooter() {
  const language =
    localStorage.getItem("nextgarage_language") || "en";

  return (
    <footer className="dashboard-footer">
      <p>
        © {new Date().getFullYear()} NextGarageLK.
        {" "}
        {language === "si"
          ? "සියලුම හිමිකම් ඇවිරිණි."
          : "All rights reserved."}
      </p>

      <span>
        {language === "si"
          ? "ඔබගේ ගමනට විශ්වාසදායක සහාය"
          : "Reliable assistance for your journey"}
      </span>
    </footer>
  );
}

export default DashboardFooter;
