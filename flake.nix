{
  description = "NGDB development environment";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";
  inputs.nixpkgs-intel-darwin.url = "github:NixOS/nixpkgs/nixpkgs-26.05-darwin";

  outputs =
    { nixpkgs, nixpkgs-intel-darwin, ... }:
    let
      forEachSystem = nixpkgs.lib.genAttrs [
        "x86_64-linux"
        "aarch64-linux"
        "x86_64-darwin"
        "aarch64-darwin"
      ];
      # Unstable no longer provides packages for Intel Macs.
      packagesFor =
        system:
        if system == "x86_64-darwin" then
          nixpkgs-intel-darwin.legacyPackages.${system}
        else
          nixpkgs.legacyPackages.${system};
    in
    {
      devShells = forEachSystem (
        system:
        let
          pkgs = packagesFor system;
        in
        {
          default = pkgs.mkShell {
            packages = with pkgs; [
              direnv
              git
              just
              nixfmt
              nodejs_24
            ];
          };
        }
      );

      formatter = forEachSystem (system: (packagesFor system).nixfmt);

      checks = forEachSystem (
        system:
        let
          pkgs = packagesFor system;
        in
        {
          nix-format = pkgs.runCommand "ngdb-nix-format" { nativeBuildInputs = [ pkgs.nixfmt ]; } ''
            nixfmt --check ${./flake.nix}
            touch "$out"
          '';
        }
      );
    };
}
