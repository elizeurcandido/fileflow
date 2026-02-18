# Registro de Fixes

Cada correcao deve ter um arquivo proprio em `ops/fixes/`, baseado em `ops/fixes/TEMPLATE.md`.

## Como registrar cada fix

1. Copie `ops/fixes/TEMPLATE.md`.
2. Nomeie o arquivo com data + id curto, exemplo: `2026-02-17-FIX-123.md`.
3. Preencha todos os campos obrigatorios.
4. Liste arquivos alterados com caminho completo no repositorio.
5. Inclua como validar (teste manual e/ou automatizado).
6. Se houver rollback ou revert, atualize este fix e registre tambem em `ops/reverts.md`.

## Convencoes

- Um fix por arquivo.
- Escrever de forma objetiva e auditavel.
- Incluir links para issue, PR e commit quando existirem.

