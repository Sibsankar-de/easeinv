import unittest

from src.config.s3 import S3ClientProvider, S3Config
from src.settings import Settings


class TestS3Config(unittest.TestCase):
    def setUp(self) -> None:
        self.config = S3Config.from_settings(
            Settings(
                S3_ENDPOINT_URL="http://seaweedfs.internal:8333",
                S3_ACCESS_KEY_ID="key",
                S3_SECRET_ACCESS_KEY="secret-key",
                S3_REGION_NAME="ap-south-1",
                S3_BUCKET_NAME="stores",
            )
        )

    def test_from_settings_maps_fields(self) -> None:
        self.assertIsInstance(self.config, S3ClientProvider)
        self.assertEqual(self.config.access_key_id, "key")
        self.assertEqual(self.config.secret_access_key, "secret-key")
        self.assertEqual(self.config.bucket_name, "stores")

    def test_create_client_uses_path_style_addressing(self) -> None:
        client = self.config.create_client()

        self.assertEqual(client.meta.endpoint_url, "http://seaweedfs.internal:8333")
        self.assertEqual(client.meta.region_name, "ap-south-1")
        url = client.generate_presigned_url(
            "get_object", Params={"Bucket": self.config.bucket_name, "Key": "file.zip"}
        )
        self.assertTrue(
            url.startswith("http://seaweedfs.internal:8333/stores/file.zip?")
        )


if __name__ == "__main__":
    unittest.main()
