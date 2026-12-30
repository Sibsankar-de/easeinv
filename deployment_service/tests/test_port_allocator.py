import unittest

from src.services.port_allocator import PortAllocator, PortPoolExhaustedError


class TestPortAllocator(unittest.TestCase):
    def setUp(self) -> None:
        self.allocator = PortAllocator(start=3000, end=3001)

    def test_allocates_distinct_ports_until_exhausted(self) -> None:
        self.assertEqual(self.allocator.allocate("a"), 3000)
        self.assertEqual(self.allocator.allocate("b"), 3001)
        with self.assertRaises(PortPoolExhaustedError):
            self.allocator.allocate("c")

    def test_released_port_is_available_again(self) -> None:
        self.allocator.allocate("a")
        self.allocator.release("a")
        self.assertEqual(self.allocator.allocate("b"), 3000)

    def test_unusable_port_is_never_allocated(self) -> None:
        self.allocator.mark_unusable(self.allocator.allocate("a"))
        self.allocator.release("a")
        self.assertEqual(self.allocator.allocate("a"), 3001)


if __name__ == "__main__":
    unittest.main()
