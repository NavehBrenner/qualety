class Settings:
    verbose = True


def inner(n):
    return n + 1


class Runner:
    def start(self, n):
        return inner(n)


class UnusedBag:
    x = 1
