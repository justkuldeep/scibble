import { createApp, log } from "./app";
const port = Number(process.env.PORT || 3000);
const app = createApp();
app.http.listen(port, () => log.info({ port }, "listening"));
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => void app.close());
