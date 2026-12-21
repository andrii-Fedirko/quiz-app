import { app } from "./app";
import { env } from "./config/env";

app.listen(env.PORT, () => {
  console.log(`Quiz API listening on port ${env.PORT}`);
});
