import { env } from "./config/env";
import { app } from "./app";

app.listen(env.port, "0.0.0.0", () => {
  console.log(`Walkstart API listening on 0.0.0.0:${env.port}`);
});
