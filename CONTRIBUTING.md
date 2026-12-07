# Contributing

Contributions are welcome, large or small. Please follow the [code of conduct](./CODE_OF_CONDUCT.md) in all your interactions with the project.

For a change to the API or the generator output, open an issue first so we can agree on the direction.

## Development workflow

Install dependencies in the root of the repository:

```sh
yarn install
```

The library is plain JavaScript and TypeScript, with no native code. The tooling is built around [yarn](https://yarnpkg.com/).

### Checks

```sh
yarn test        # Jest; generates the test icons first
yarn typecheck   # tsc --noEmit
yarn lint        # ESLint
yarn bench       # Node benchmark of IconView
```

Add tests for your change when you can. The generator and the SVG normalizer have their tests in `scripts/icons/__tests__`, and `IconView` in `src/__tests__`.

### Example app

The `example` folder is a React Native app that uses the library from the repository. Install its dependencies once:

```sh
yarn example install
```

Then generate the icons and run it:

```sh
yarn example generateIcons
yarn example pods
yarn example ios
yarn example android
```

To start only Metro, use `yarn example start`. Run `yarn example generateIcons` again after you change the generator or the icons in `example/src/icons`.

## Commit messages

Commits follow [conventional commits](https://www.conventionalcommits.org/en):

- `fix`: a bug fix
- `feat`: a new feature
- `perf`: a performance improvement
- `refactor`: a change that is neither a fix nor a feature
- `docs`: documentation
- `test`: tests
- `chore`: tooling and CI

## Sending a pull request

- Keep it small and focused on one change.
- Make sure `yarn test`, `yarn typecheck` and `yarn lint` pass.
- Update the README and the changelog when behaviour changes.
