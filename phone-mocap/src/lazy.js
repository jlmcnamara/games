// Downloads a module only when it is first needed.

const failures = new Map();

// Some browsers remember a failed module download for the life of the page,
// so every retry asks for the same file under a fresh address.
export async function lazyModule(firstTry, url) {
  const failed = failures.get(url.href) || 0;
  try {
    return await (failed ? import(url.href + '?retry=' + failed) : firstTry());
  } catch (error) {
    failures.set(url.href, failed + 1);
    throw error;
  }
}
