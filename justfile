default:
    @just --list

fmt:
    nix fmt -- flake.nix

fmt-check:
    nix fmt -- --check flake.nix

check:
    nix flake check

install:
    npm ci

dev:
    npm run dev

build:
    npm run build

test:
    npm test

lint:
    npm run lint

format:
    npm run format

validate:
    npm run validate
