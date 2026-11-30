import type { capSQLiteVersionUpgrade } from '@capacitor-community/sqlite'
import zodiacSchemaSql from '../../../database/migrations/002_zodiac.sql?raw'
import zodiacSeedSql from '../../../database/seeds/003_zodiac.sql?raw'
import translationSchemaSql from '../../../database/migrations/003_translations.sql?raw'
import legacyVietnameseTranslationSeedSql from '../../../database/seeds/003_translations_vi.sql?raw'
import translationSeedSql from '../../../database/seeds/004_translations.sql?raw'
import expandedLocaleSchemaSql from '../../../database/migrations/004_expand_locales.sql?raw'
import refreshedTranslationsSql from '../../../database/migrations/005_refresh_translations.sql?raw'
import refreshedTranslationsV6Sql from '../../../database/migrations/006_refresh_translations.sql?raw'
import refreshedVietnameseCopyV7Sql from '../../../database/migrations/007_refresh_vietnamese_copy.sql?raw'
import expandedVietnameseCardMeaningsV8Sql from '../../../database/migrations/008_expand_card_meanings_vi.sql?raw'
import refreshedCardMeaningsV9Sql from '../../../database/migrations/009_refresh_card_meanings.sql?raw'
import simplifiedChineseV10Sql from '../../../database/migrations/010_add_simplified_chinese.sql?raw'
import { migrationStatements } from './sqlStatements'

// The SQL files are shared with the DB Browser/build workflow, so fresh
// installs and upgrades from the bundled v1 database use the same schema/data.
export const CARD_DATABASE_UPGRADES: capSQLiteVersionUpgrade[] = [
  {
    toVersion: 2,
    statements: migrationStatements(zodiacSchemaSql, zodiacSeedSql)
  },
  {
    toVersion: 3,
    statements: migrationStatements(translationSchemaSql, legacyVietnameseTranslationSeedSql)
  },
  {
    toVersion: 4,
    statements: migrationStatements(expandedLocaleSchemaSql)
  },
  {
    toVersion: 5,
    statements: migrationStatements(refreshedTranslationsSql, translationSeedSql)
  },
  {
    toVersion: 6,
    statements: migrationStatements(refreshedTranslationsV6Sql, translationSeedSql)
  },
  {
    toVersion: 7,
    statements: migrationStatements(refreshedVietnameseCopyV7Sql, translationSeedSql)
  },
  {
    toVersion: 8,
    statements: migrationStatements(expandedVietnameseCardMeaningsV8Sql)
  },
  {
    toVersion: 9,
    statements: migrationStatements(refreshedCardMeaningsV9Sql)
  },
  {
    toVersion: 10,
    statements: migrationStatements(simplifiedChineseV10Sql)
  }
]
