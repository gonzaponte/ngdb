default:
    @just --list

fmt:
    nix fmt -- flake.nix

fmt-check:
    nix fmt -- --check flake.nix

check:
    nix flake check
