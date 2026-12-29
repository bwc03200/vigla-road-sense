# Votes sur les dangers et code de convoi
- useConvoy.joinConvoy (utilisateurs connectés) appelle la RPC join_convoy. Mode invité inchangé.
- Migration appliquée par Lovable (commit 8f8b8f7, dossier drizzle/migrations) : confirm_hazard, deny_hazard, join_convoy.
- SQL essayé sur vigla-test, puis appliqué à la vraie base par Lovable (message de confirmation de Lovable).
