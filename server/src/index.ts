import { app } from "./app";

// listen() lives here, not in app.ts, so tests can import the app without opening a port
const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
