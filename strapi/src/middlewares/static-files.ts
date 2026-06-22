const fs = require("fs/promises");
const path = require("path");
const ts = require("typescript");

const routePrefix = "/r";
const sourceDir = path.resolve(process.cwd(), "../next/r");

module.exports = () => {
  return async (ctx, next) => {
    if (!ctx.path.startsWith(routePrefix)) return next();

    const filePath = path.join(sourceDir, ctx.path.replace(routePrefix, ""));

    try {
      if (filePath.endsWith(".ts")) {
        const source = await fs.readFile(filePath, "utf8");

        const { outputText } = ts.transpileModule(source, {
          compilerOptions: { module: ts.ModuleKind.ESNext },
        });

        ctx.type = "application/javascript";
        ctx.body = outputText;
        return;
      }

      return next();
    } catch {
      return next();
    }
  };
};

