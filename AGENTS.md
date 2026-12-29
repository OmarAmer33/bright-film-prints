<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep composed-sheet computation in builder-core.ts and server resolution in builder.server.ts; quote and checkout share them to prevent pricing divergence.
- Built-sheet tables are service-role only, immutable inputs; no stored length, breakdown or price. Checkout must revalidate and reprice their rows.

- Upload bytes never pass through the app server: the browser sends files to storage via a server-issued one-path target (`upload-client.ts`), and `uploads.server.ts` verifies and measures the stored object from a ranged read before writing the `uploads` row (row id = path id). Why: server memory cannot hold large sheets, and sizes must never come from the client. Upload limits live only in `uploads-core.ts` and must match the bucket's.
